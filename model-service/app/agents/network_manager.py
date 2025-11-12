"""
Network security manager for sandbox environments
Handles network isolation, access controls, and traffic monitoring
"""

import logging
import subprocess
from typing import Dict, List, Optional, Any
from dataclasses import dataclass
import docker
import ipaddress
import json

logger = logging.getLogger(__name__)

@dataclass
class NetworkPolicy:
    """Network policy configuration"""
    allow_outbound: bool = False
    allowed_ports: List[int] = None
    allowed_hosts: List[str] = None
    allowed_subnets: List[str] = None
    max_bandwidth: str = "10mbps"
    rate_limit: bool = True
    enable_logging: bool = True


class NetworkManager:
    """Manages network security for sandbox environments"""

    def __init__(self):
        self.client = docker.from_env()
        self.networks: Dict[str, Any] = {}
        self.policies: Dict[str, NetworkPolicy] = {}

    async def create_network(self, sandbox_id: str, policy: NetworkPolicy) -> str:
        """Create an isolated network for a sandbox"""
        try:
            # Create Docker network
            network = self.client.networks.create(
                name=f"sandbox-net-{sandbox_id}",
                driver="bridge",
                internal=not policy.allow_outbound,
                enable_ipv6=False,
                options={
                    "com.docker.network.bridge.enable_ip_masquerade": "false",
                    "com.docker.network.bridge.enable_icc": "false"
                }
            )

            # Store network info
            self.networks[sandbox_id] = {
                "id": network.id,
                "network": network,
                "containers": set(),
                "created_at": datetime.utcnow()
            }
            self.policies[sandbox_id] = policy

            # Set up network policies
            await self._configure_network_policies(sandbox_id, network.id)

            logger.info(f"Created network for sandbox {sandbox_id}")
            return network.id

        except Exception as e:
            logger.error(f"Failed to create network for sandbox {sandbox_id}: {str(e)}")
            await self.cleanup_network(sandbox_id)
            raise

    async def _configure_network_policies(self, sandbox_id: str, network_id: str):
        """Configure network policies and firewall rules"""
        try:
            policy = self.policies[sandbox_id]

            # Base isolation rules
            self._add_iptables_rule(f"-A DOCKER-USER -i docker0 -o ! docker0 -j DROP")
            
            if policy.allow_outbound:
                # Allow specific ports
                if policy.allowed_ports:
                    for port in policy.allowed_ports:
                        self._add_iptables_rule(
                            f"-A DOCKER-USER -s {network_id} -p tcp --dport {port} -j ACCEPT"
                        )

                # Allow specific hosts
                if policy.allowed_hosts:
                    for host in policy.allowed_hosts:
                        self._add_iptables_rule(
                            f"-A DOCKER-USER -s {network_id} -d {host} -j ACCEPT"
                        )

                # Allow specific subnets
                if policy.allowed_subnets:
                    for subnet in policy.allowed_subnets:
                        self._add_iptables_rule(
                            f"-A DOCKER-USER -s {network_id} -d {subnet} -j ACCEPT"
                        )

            # Set up bandwidth limits
            if policy.rate_limit:
                self._setup_traffic_control(network_id, policy.max_bandwidth)

            # Enable logging if requested
            if policy.enable_logging:
                self._add_iptables_rule(
                    f"-A DOCKER-USER -s {network_id} -j LOG --log-prefix 'SANDBOX-NET: '"
                )

        except Exception as e:
            logger.error(f"Failed to configure network policies for {sandbox_id}: {str(e)}")
            raise

    def _add_iptables_rule(self, rule: str):
        """Add an iptables rule"""
        try:
            subprocess.run(["iptables"] + rule.split(), check=True)
        except subprocess.CalledProcessError as e:
            logger.error(f"Failed to add iptables rule: {rule}, error: {str(e)}")
            raise

    def _setup_traffic_control(self, network_id: str, bandwidth: str):
        """Set up traffic control for bandwidth limiting"""
        try:
            # Get network interface
            result = subprocess.run(
                ["docker", "network", "inspect", network_id],
                capture_output=True,
                text=True,
                check=True
            )
            network_info = json.loads(result.stdout)[0]
            interface = network_info["Options"].get("com.docker.network.bridge.name", "")

            if interface:
                # Add traffic control qdisc
                subprocess.run(
                    ["tc", "qdisc", "add", "dev", interface, "root", "tbf",
                     "rate", bandwidth, "latency", "50ms", "burst", "32kbit"],
                    check=True
                )
        except Exception as e:
            logger.error(f"Failed to setup traffic control: {str(e)}")
            raise

    async def connect_container(self, sandbox_id: str, container_id: str):
        """Connect a container to its isolated network"""
        try:
            if sandbox_id not in self.networks:
                raise ValueError(f"Network not found for sandbox {sandbox_id}")

            network_info = self.networks[sandbox_id]
            network = network_info["network"]

            # Connect container to network
            network.connect(container_id)
            network_info["containers"].add(container_id)

            logger.info(f"Connected container {container_id} to network {sandbox_id}")

        except Exception as e:
            logger.error(f"Failed to connect container to network: {str(e)}")
            raise

    async def disconnect_container(self, sandbox_id: str, container_id: str):
        """Disconnect a container from its network"""
        try:
            if sandbox_id in self.networks:
                network_info = self.networks[sandbox_id]
                if container_id in network_info["containers"]:
                    network = network_info["network"]
                    network.disconnect(container_id)
                    network_info["containers"].remove(container_id)
                    logger.info(f"Disconnected container {container_id} from network {sandbox_id}")

        except Exception as e:
            logger.error(f"Failed to disconnect container from network: {str(e)}")
            raise

    async def cleanup_network(self, sandbox_id: str):
        """Clean up network resources for a sandbox"""
        try:
            if sandbox_id in self.networks:
                network_info = self.networks[sandbox_id]
                network = network_info["network"]

                # Disconnect all containers
                for container_id in network_info["containers"]:
                    try:
                        network.disconnect(container_id)
                    except Exception as e:
                        logger.error(f"Failed to disconnect container {container_id}: {str(e)}")

                # Remove network
                try:
                    network.remove()
                except Exception as e:
                    logger.error(f"Failed to remove network: {str(e)}")

                # Clean up iptables rules
                try:
                    subprocess.run(
                        ["iptables", "-F", "DOCKER-USER"],
                        check=False
                    )
                except Exception as e:
                    logger.error(f"Failed to clean up iptables rules: {str(e)}")

                # Remove from tracking
                del self.networks[sandbox_id]
                self.policies.pop(sandbox_id, None)

                logger.info(f"Cleaned up network for sandbox {sandbox_id}")

        except Exception as e:
            logger.error(f"Failed to clean up network: {str(e)}")
            # Ensure network is removed from tracking even if cleanup fails
            self.networks.pop(sandbox_id, None)
            self.policies.pop(sandbox_id, None)