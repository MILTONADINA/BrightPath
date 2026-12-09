//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_principal_dto.g.dart';

/// BffPrincipalDto
///
/// Properties:
/// * [userId]
/// * [tenantId]
/// * [role]
/// * [mustChangePassword]
/// * [assurance]
/// * [mfaRequired]
/// * [subjectReference]
@BuiltValue()
abstract class BffPrincipalDto
    implements Built<BffPrincipalDto, BffPrincipalDtoBuilder> {
  @BuiltValueField(wireName: r'userId')
  String get userId;

  @BuiltValueField(wireName: r'tenantId')
  String? get tenantId;

  @BuiltValueField(wireName: r'role')
  String get role;

  @BuiltValueField(wireName: r'mustChangePassword')
  bool get mustChangePassword;

  @BuiltValueField(wireName: r'assurance')
  BffPrincipalDtoAssuranceEnum get assurance;
  // enum assuranceEnum {  aal1,  aal2,  };

  @BuiltValueField(wireName: r'mfaRequired')
  bool get mfaRequired;

  @BuiltValueField(wireName: r'subjectReference')
  String get subjectReference;

  BffPrincipalDto._();

  factory BffPrincipalDto([void updates(BffPrincipalDtoBuilder b)]) =
      _$BffPrincipalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffPrincipalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffPrincipalDto> get serializer =>
      _$BffPrincipalDtoSerializer();
}

class _$BffPrincipalDtoSerializer
    implements PrimitiveSerializer<BffPrincipalDto> {
  @override
  final Iterable<Type> types = const [BffPrincipalDto, _$BffPrincipalDto];

  @override
  final String wireName = r'BffPrincipalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffPrincipalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userId';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'tenantId';
    yield object.tenantId == null
        ? null
        : serializers.serialize(
            object.tenantId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(String),
    );
    yield r'mustChangePassword';
    yield serializers.serialize(
      object.mustChangePassword,
      specifiedType: const FullType(bool),
    );
    yield r'assurance';
    yield serializers.serialize(
      object.assurance,
      specifiedType: const FullType(BffPrincipalDtoAssuranceEnum),
    );
    yield r'mfaRequired';
    yield serializers.serialize(
      object.mfaRequired,
      specifiedType: const FullType(bool),
    );
    yield r'subjectReference';
    yield serializers.serialize(
      object.subjectReference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffPrincipalDto object, {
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
    required BffPrincipalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'tenantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tenantId = valueDes;
          break;
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.role = valueDes;
          break;
        case r'mustChangePassword':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.mustChangePassword = valueDes;
          break;
        case r'assurance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BffPrincipalDtoAssuranceEnum),
                  )
                  as BffPrincipalDtoAssuranceEnum;
          result.assurance = valueDes;
          break;
        case r'mfaRequired':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.mfaRequired = valueDes;
          break;
        case r'subjectReference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectReference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffPrincipalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffPrincipalDtoBuilder();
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

class BffPrincipalDtoAssuranceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'aal1')
  static const BffPrincipalDtoAssuranceEnum aal1 =
      _$bffPrincipalDtoAssuranceEnum_aal1;
  @BuiltValueEnumConst(wireName: r'aal2')
  static const BffPrincipalDtoAssuranceEnum aal2 =
      _$bffPrincipalDtoAssuranceEnum_aal2;

  static Serializer<BffPrincipalDtoAssuranceEnum> get serializer =>
      _$bffPrincipalDtoAssuranceEnumSerializer;

  const BffPrincipalDtoAssuranceEnum._(String name) : super(name);

  static BuiltSet<BffPrincipalDtoAssuranceEnum> get values =>
      _$bffPrincipalDtoAssuranceEnumValues;
  static BffPrincipalDtoAssuranceEnum valueOf(String name) =>
      _$bffPrincipalDtoAssuranceEnumValueOf(name);
}
