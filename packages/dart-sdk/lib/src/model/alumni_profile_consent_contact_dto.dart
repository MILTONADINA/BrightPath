//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_contact_dto.g.dart';

/// AlumniProfileConsentContactDto
///
/// Properties:
/// * [intentId] - Client intent identifier for replay
/// * [expectedVersion] - Version the client last read (0 when none exists)
/// * [value] - Email address or phone number
/// * [purpose]
@BuiltValue()
abstract class AlumniProfileConsentContactDto
    implements
        Built<
          AlumniProfileConsentContactDto,
          AlumniProfileConsentContactDtoBuilder
        > {
  /// Client intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the client last read (0 when none exists)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Email address or phone number
  @BuiltValueField(wireName: r'value')
  String get value;

  @BuiltValueField(wireName: r'purpose')
  AlumniProfileConsentContactDtoPurposeEnum get purpose;
  // enum purposeEnum {  DIRECTORY,  MENTORSHIP,  RECRUITMENT,  RESEARCH,  FUNDRAISING,  };

  AlumniProfileConsentContactDto._();

  factory AlumniProfileConsentContactDto([
    void updates(AlumniProfileConsentContactDtoBuilder b),
  ]) = _$AlumniProfileConsentContactDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentContactDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentContactDto> get serializer =>
      _$AlumniProfileConsentContactDtoSerializer();
}

class _$AlumniProfileConsentContactDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentContactDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentContactDto,
    _$AlumniProfileConsentContactDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentContactDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentContactDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(AlumniProfileConsentContactDtoPurposeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentContactDto object, {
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
    required AlumniProfileConsentContactDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.value = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentContactDtoPurposeEnum,
                    ),
                  )
                  as AlumniProfileConsentContactDtoPurposeEnum;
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
  AlumniProfileConsentContactDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentContactDtoBuilder();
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

class AlumniProfileConsentContactDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DIRECTORY')
  static const AlumniProfileConsentContactDtoPurposeEnum DIRECTORY =
      _$alumniProfileConsentContactDtoPurposeEnum_DIRECTORY;
  @BuiltValueEnumConst(wireName: r'MENTORSHIP')
  static const AlumniProfileConsentContactDtoPurposeEnum MENTORSHIP =
      _$alumniProfileConsentContactDtoPurposeEnum_MENTORSHIP;
  @BuiltValueEnumConst(wireName: r'RECRUITMENT')
  static const AlumniProfileConsentContactDtoPurposeEnum RECRUITMENT =
      _$alumniProfileConsentContactDtoPurposeEnum_RECRUITMENT;
  @BuiltValueEnumConst(wireName: r'RESEARCH')
  static const AlumniProfileConsentContactDtoPurposeEnum RESEARCH =
      _$alumniProfileConsentContactDtoPurposeEnum_RESEARCH;
  @BuiltValueEnumConst(wireName: r'FUNDRAISING')
  static const AlumniProfileConsentContactDtoPurposeEnum FUNDRAISING =
      _$alumniProfileConsentContactDtoPurposeEnum_FUNDRAISING;

  static Serializer<AlumniProfileConsentContactDtoPurposeEnum> get serializer =>
      _$alumniProfileConsentContactDtoPurposeEnumSerializer;

  const AlumniProfileConsentContactDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<AlumniProfileConsentContactDtoPurposeEnum> get values =>
      _$alumniProfileConsentContactDtoPurposeEnumValues;
  static AlumniProfileConsentContactDtoPurposeEnum valueOf(String name) =>
      _$alumniProfileConsentContactDtoPurposeEnumValueOf(name);
}
