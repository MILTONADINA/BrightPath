//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_field_version_dto.g.dart';

/// AlumniProfileConsentFieldVersionDto
///
/// Properties:
/// * [field]
/// * [version]
@BuiltValue()
abstract class AlumniProfileConsentFieldVersionDto
    implements
        Built<
          AlumniProfileConsentFieldVersionDto,
          AlumniProfileConsentFieldVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'field')
  AlumniProfileConsentFieldVersionDtoFieldEnum get field;
  // enum fieldEnum {  BIO,  ACHIEVEMENTS,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  AlumniProfileConsentFieldVersionDto._();

  factory AlumniProfileConsentFieldVersionDto([
    void updates(AlumniProfileConsentFieldVersionDtoBuilder b),
  ]) = _$AlumniProfileConsentFieldVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentFieldVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentFieldVersionDto> get serializer =>
      _$AlumniProfileConsentFieldVersionDtoSerializer();
}

class _$AlumniProfileConsentFieldVersionDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentFieldVersionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentFieldVersionDto,
    _$AlumniProfileConsentFieldVersionDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentFieldVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentFieldVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'field';
    yield serializers.serialize(
      object.field,
      specifiedType: const FullType(
        AlumniProfileConsentFieldVersionDtoFieldEnum,
      ),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentFieldVersionDto object, {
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
    required AlumniProfileConsentFieldVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'field':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentFieldVersionDtoFieldEnum,
                    ),
                  )
                  as AlumniProfileConsentFieldVersionDtoFieldEnum;
          result.field = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentFieldVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentFieldVersionDtoBuilder();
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

class AlumniProfileConsentFieldVersionDtoFieldEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BIO')
  static const AlumniProfileConsentFieldVersionDtoFieldEnum BIO =
      _$alumniProfileConsentFieldVersionDtoFieldEnum_BIO;
  @BuiltValueEnumConst(wireName: r'ACHIEVEMENTS')
  static const AlumniProfileConsentFieldVersionDtoFieldEnum ACHIEVEMENTS =
      _$alumniProfileConsentFieldVersionDtoFieldEnum_ACHIEVEMENTS;

  static Serializer<AlumniProfileConsentFieldVersionDtoFieldEnum>
  get serializer => _$alumniProfileConsentFieldVersionDtoFieldEnumSerializer;

  const AlumniProfileConsentFieldVersionDtoFieldEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentFieldVersionDtoFieldEnum> get values =>
      _$alumniProfileConsentFieldVersionDtoFieldEnumValues;
  static AlumniProfileConsentFieldVersionDtoFieldEnum valueOf(String name) =>
      _$alumniProfileConsentFieldVersionDtoFieldEnumValueOf(name);
}
