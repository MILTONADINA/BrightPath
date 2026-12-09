//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_contact_state_dto.g.dart';

/// AlumniProfileConsentContactStateDto
///
/// Properties:
/// * [kind]
/// * [version]
/// * [purpose]
/// * [verified]
@BuiltValue()
abstract class AlumniProfileConsentContactStateDto
    implements
        Built<
          AlumniProfileConsentContactStateDto,
          AlumniProfileConsentContactStateDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  AlumniProfileConsentContactStateDtoKindEnum get kind;
  // enum kindEnum {  EMAIL,  PHONE,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'purpose')
  AlumniProfileConsentContactStateDtoPurposeEnum get purpose;
  // enum purposeEnum {  DIRECTORY,  MENTORSHIP,  RECRUITMENT,  RESEARCH,  FUNDRAISING,  };

  @BuiltValueField(wireName: r'verified')
  bool get verified;

  AlumniProfileConsentContactStateDto._();

  factory AlumniProfileConsentContactStateDto([
    void updates(AlumniProfileConsentContactStateDtoBuilder b),
  ]) = _$AlumniProfileConsentContactStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentContactStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentContactStateDto> get serializer =>
      _$AlumniProfileConsentContactStateDtoSerializer();
}

class _$AlumniProfileConsentContactStateDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentContactStateDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentContactStateDto,
    _$AlumniProfileConsentContactStateDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentContactStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentContactStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        AlumniProfileConsentContactStateDtoKindEnum,
      ),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        AlumniProfileConsentContactStateDtoPurposeEnum,
      ),
    );
    yield r'verified';
    yield serializers.serialize(
      object.verified,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentContactStateDto object, {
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
    required AlumniProfileConsentContactStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentContactStateDtoKindEnum,
                    ),
                  )
                  as AlumniProfileConsentContactStateDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentContactStateDtoPurposeEnum,
                    ),
                  )
                  as AlumniProfileConsentContactStateDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'verified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.verified = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentContactStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentContactStateDtoBuilder();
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

class AlumniProfileConsentContactStateDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EMAIL')
  static const AlumniProfileConsentContactStateDtoKindEnum EMAIL =
      _$alumniProfileConsentContactStateDtoKindEnum_EMAIL;
  @BuiltValueEnumConst(wireName: r'PHONE')
  static const AlumniProfileConsentContactStateDtoKindEnum PHONE =
      _$alumniProfileConsentContactStateDtoKindEnum_PHONE;

  static Serializer<AlumniProfileConsentContactStateDtoKindEnum>
  get serializer => _$alumniProfileConsentContactStateDtoKindEnumSerializer;

  const AlumniProfileConsentContactStateDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentContactStateDtoKindEnum> get values =>
      _$alumniProfileConsentContactStateDtoKindEnumValues;
  static AlumniProfileConsentContactStateDtoKindEnum valueOf(String name) =>
      _$alumniProfileConsentContactStateDtoKindEnumValueOf(name);
}

class AlumniProfileConsentContactStateDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DIRECTORY')
  static const AlumniProfileConsentContactStateDtoPurposeEnum DIRECTORY =
      _$alumniProfileConsentContactStateDtoPurposeEnum_DIRECTORY;
  @BuiltValueEnumConst(wireName: r'MENTORSHIP')
  static const AlumniProfileConsentContactStateDtoPurposeEnum MENTORSHIP =
      _$alumniProfileConsentContactStateDtoPurposeEnum_MENTORSHIP;
  @BuiltValueEnumConst(wireName: r'RECRUITMENT')
  static const AlumniProfileConsentContactStateDtoPurposeEnum RECRUITMENT =
      _$alumniProfileConsentContactStateDtoPurposeEnum_RECRUITMENT;
  @BuiltValueEnumConst(wireName: r'RESEARCH')
  static const AlumniProfileConsentContactStateDtoPurposeEnum RESEARCH =
      _$alumniProfileConsentContactStateDtoPurposeEnum_RESEARCH;
  @BuiltValueEnumConst(wireName: r'FUNDRAISING')
  static const AlumniProfileConsentContactStateDtoPurposeEnum FUNDRAISING =
      _$alumniProfileConsentContactStateDtoPurposeEnum_FUNDRAISING;

  static Serializer<AlumniProfileConsentContactStateDtoPurposeEnum>
  get serializer => _$alumniProfileConsentContactStateDtoPurposeEnumSerializer;

  const AlumniProfileConsentContactStateDtoPurposeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentContactStateDtoPurposeEnum> get values =>
      _$alumniProfileConsentContactStateDtoPurposeEnumValues;
  static AlumniProfileConsentContactStateDtoPurposeEnum valueOf(String name) =>
      _$alumniProfileConsentContactStateDtoPurposeEnumValueOf(name);
}
