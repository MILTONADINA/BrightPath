//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_capabilities_permission_check_dto.g.dart';

/// PrincipalCapabilitiesPermissionCheckDto
///
/// Properties:
/// * [operationId]
/// * [organizationId]
/// * [purpose]
@BuiltValue()
abstract class PrincipalCapabilitiesPermissionCheckDto
    implements
        Built<
          PrincipalCapabilitiesPermissionCheckDto,
          PrincipalCapabilitiesPermissionCheckDtoBuilder
        > {
  @BuiltValueField(wireName: r'operation_id')
  String get operationId;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  PrincipalCapabilitiesPermissionCheckDto._();

  factory PrincipalCapabilitiesPermissionCheckDto([
    void updates(PrincipalCapabilitiesPermissionCheckDtoBuilder b),
  ]) = _$PrincipalCapabilitiesPermissionCheckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalCapabilitiesPermissionCheckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCapabilitiesPermissionCheckDto> get serializer =>
      _$PrincipalCapabilitiesPermissionCheckDtoSerializer();
}

class _$PrincipalCapabilitiesPermissionCheckDtoSerializer
    implements PrimitiveSerializer<PrincipalCapabilitiesPermissionCheckDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalCapabilitiesPermissionCheckDto,
    _$PrincipalCapabilitiesPermissionCheckDto,
  ];

  @override
  final String wireName = r'PrincipalCapabilitiesPermissionCheckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCapabilitiesPermissionCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation_id';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalCapabilitiesPermissionCheckDto object, {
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
    required PrincipalCapabilitiesPermissionCheckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operationId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalCapabilitiesPermissionCheckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCapabilitiesPermissionCheckDtoBuilder();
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
