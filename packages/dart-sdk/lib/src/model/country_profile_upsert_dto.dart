//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_upsert_dto.g.dart';

/// CountryProfileUpsertDto
///
/// Properties:
/// * [version]
/// * [status] - ENABLED is never accepted.
/// * [institutionTypes]
/// * [locales]
/// * [scripts]
/// * [direction]
/// * [timezonePolicy]
/// * [calendarPolicy]
/// * [rules] - phone/address/name/label_sets rule sets only.
/// * [currencies]
/// * [deviceEnvelopeRef] - Content-addressed device envelope ref `<path>@sha256:<hex>`; required for EVIDENCED.
/// * [evidenceRefs] - Per-claim content-addressed evidence refs; every claim needs evidence for EVIDENCED.
/// * [intentId]
@BuiltValue()
abstract class CountryProfileUpsertDto
    implements Built<CountryProfileUpsertDto, CountryProfileUpsertDtoBuilder> {
  @BuiltValueField(wireName: r'version')
  int get version;

  /// ENABLED is never accepted.
  @BuiltValueField(wireName: r'status')
  CountryProfileUpsertDtoStatusEnum get status;
  // enum statusEnum {  PROPOSAL,  EVIDENCED,  RETIRED,  };

  @BuiltValueField(wireName: r'institution_types')
  BuiltList<String> get institutionTypes;

  @BuiltValueField(wireName: r'locales')
  BuiltList<String> get locales;

  @BuiltValueField(wireName: r'scripts')
  BuiltList<String> get scripts;

  @BuiltValueField(wireName: r'direction')
  CountryProfileUpsertDtoDirectionEnum get direction;
  // enum directionEnum {  LTR,  RTL,  };

  @BuiltValueField(wireName: r'timezone_policy')
  BuiltMap<String, JsonObject?> get timezonePolicy;

  @BuiltValueField(wireName: r'calendar_policy')
  BuiltMap<String, JsonObject?> get calendarPolicy;

  /// phone/address/name/label_sets rule sets only.
  @BuiltValueField(wireName: r'rules')
  BuiltMap<String, JsonObject?> get rules;

  @BuiltValueField(wireName: r'currencies')
  BuiltList<String> get currencies;

  /// Content-addressed device envelope ref `<path>@sha256:<hex>`; required for EVIDENCED.
  @BuiltValueField(wireName: r'device_envelope_ref')
  String? get deviceEnvelopeRef;

  /// Per-claim content-addressed evidence refs; every claim needs evidence for EVIDENCED.
  @BuiltValueField(wireName: r'evidence_refs')
  BuiltMap<String, BuiltList<String>> get evidenceRefs;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CountryProfileUpsertDto._();

  factory CountryProfileUpsertDto([
    void updates(CountryProfileUpsertDtoBuilder b),
  ]) = _$CountryProfileUpsertDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfileUpsertDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfileUpsertDto> get serializer =>
      _$CountryProfileUpsertDtoSerializer();
}

class _$CountryProfileUpsertDtoSerializer
    implements PrimitiveSerializer<CountryProfileUpsertDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfileUpsertDto,
    _$CountryProfileUpsertDto,
  ];

  @override
  final String wireName = r'CountryProfileUpsertDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfileUpsertDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CountryProfileUpsertDtoStatusEnum),
    );
    yield r'institution_types';
    yield serializers.serialize(
      object.institutionTypes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'locales';
    yield serializers.serialize(
      object.locales,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'scripts';
    yield serializers.serialize(
      object.scripts,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'direction';
    yield serializers.serialize(
      object.direction,
      specifiedType: const FullType(CountryProfileUpsertDtoDirectionEnum),
    );
    yield r'timezone_policy';
    yield serializers.serialize(
      object.timezonePolicy,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'calendar_policy';
    yield serializers.serialize(
      object.calendarPolicy,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'rules';
    yield serializers.serialize(
      object.rules,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'currencies';
    yield serializers.serialize(
      object.currencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.deviceEnvelopeRef != null) {
      yield r'device_envelope_ref';
      yield serializers.serialize(
        object.deviceEnvelopeRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'evidence_refs';
    yield serializers.serialize(
      object.evidenceRefs,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(BuiltList, [FullType(String)]),
      ]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CountryProfileUpsertDto object, {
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
    required CountryProfileUpsertDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CountryProfileUpsertDtoStatusEnum,
                    ),
                  )
                  as CountryProfileUpsertDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'institution_types':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.institutionTypes.replace(valueDes);
          break;
        case r'locales':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.locales.replace(valueDes);
          break;
        case r'scripts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.scripts.replace(valueDes);
          break;
        case r'direction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CountryProfileUpsertDtoDirectionEnum,
                    ),
                  )
                  as CountryProfileUpsertDtoDirectionEnum;
          result.direction = valueDes;
          break;
        case r'timezone_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.timezonePolicy.replace(valueDes);
          break;
        case r'calendar_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.calendarPolicy.replace(valueDes);
          break;
        case r'rules':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.rules.replace(valueDes);
          break;
        case r'currencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.currencies.replace(valueDes);
          break;
        case r'device_envelope_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.deviceEnvelopeRef = valueDes;
          break;
        case r'evidence_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(BuiltList, [FullType(String)]),
                    ]),
                  )
                  as BuiltMap<String, BuiltList<String>>;
          result.evidenceRefs.replace(valueDes);
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CountryProfileUpsertDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfileUpsertDtoBuilder();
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

class CountryProfileUpsertDtoStatusEnum extends EnumClass {
  /// ENABLED is never accepted.
  @BuiltValueEnumConst(wireName: r'PROPOSAL')
  static const CountryProfileUpsertDtoStatusEnum PROPOSAL =
      _$countryProfileUpsertDtoStatusEnum_PROPOSAL;

  /// ENABLED is never accepted.
  @BuiltValueEnumConst(wireName: r'EVIDENCED')
  static const CountryProfileUpsertDtoStatusEnum EVIDENCED =
      _$countryProfileUpsertDtoStatusEnum_EVIDENCED;

  /// ENABLED is never accepted.
  @BuiltValueEnumConst(wireName: r'RETIRED')
  static const CountryProfileUpsertDtoStatusEnum RETIRED =
      _$countryProfileUpsertDtoStatusEnum_RETIRED;

  static Serializer<CountryProfileUpsertDtoStatusEnum> get serializer =>
      _$countryProfileUpsertDtoStatusEnumSerializer;

  const CountryProfileUpsertDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CountryProfileUpsertDtoStatusEnum> get values =>
      _$countryProfileUpsertDtoStatusEnumValues;
  static CountryProfileUpsertDtoStatusEnum valueOf(String name) =>
      _$countryProfileUpsertDtoStatusEnumValueOf(name);
}

class CountryProfileUpsertDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LTR')
  static const CountryProfileUpsertDtoDirectionEnum LTR =
      _$countryProfileUpsertDtoDirectionEnum_LTR;
  @BuiltValueEnumConst(wireName: r'RTL')
  static const CountryProfileUpsertDtoDirectionEnum RTL =
      _$countryProfileUpsertDtoDirectionEnum_RTL;

  static Serializer<CountryProfileUpsertDtoDirectionEnum> get serializer =>
      _$countryProfileUpsertDtoDirectionEnumSerializer;

  const CountryProfileUpsertDtoDirectionEnum._(String name) : super(name);

  static BuiltSet<CountryProfileUpsertDtoDirectionEnum> get values =>
      _$countryProfileUpsertDtoDirectionEnumValues;
  static CountryProfileUpsertDtoDirectionEnum valueOf(String name) =>
      _$countryProfileUpsertDtoDirectionEnumValueOf(name);
}
