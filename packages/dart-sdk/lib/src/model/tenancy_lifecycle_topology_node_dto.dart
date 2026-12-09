//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_topology_node_dto.g.dart';

/// TenancyLifecycleTopologyNodeDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [type] - Organization type ('group' for a group root)
/// * [parentOrganizationId]
@BuiltValue()
abstract class TenancyLifecycleTopologyNodeDto
    implements
        Built<
          TenancyLifecycleTopologyNodeDto,
          TenancyLifecycleTopologyNodeDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  /// Organization type ('group' for a group root)
  @BuiltValueField(wireName: r'type')
  String get type;

  @BuiltValueField(wireName: r'parent_organization_id')
  String? get parentOrganizationId;

  TenancyLifecycleTopologyNodeDto._();

  factory TenancyLifecycleTopologyNodeDto([
    void updates(TenancyLifecycleTopologyNodeDtoBuilder b),
  ]) = _$TenancyLifecycleTopologyNodeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleTopologyNodeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleTopologyNodeDto> get serializer =>
      _$TenancyLifecycleTopologyNodeDtoSerializer();
}

class _$TenancyLifecycleTopologyNodeDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleTopologyNodeDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleTopologyNodeDto,
    _$TenancyLifecycleTopologyNodeDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleTopologyNodeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleTopologyNodeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    yield r'parent_organization_id';
    yield object.parentOrganizationId == null
        ? null
        : serializers.serialize(
            object.parentOrganizationId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleTopologyNodeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required TenancyLifecycleTopologyNodeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'parent_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.parentOrganizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleTopologyNodeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleTopologyNodeDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
