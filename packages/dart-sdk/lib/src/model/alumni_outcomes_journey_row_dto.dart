//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_journey_row_dto.g.dart';

/// AlumniOutcomesJourneyRowDto
///
/// Properties:
/// * [id]
/// * [journey]
/// * [surface]
/// * [declaredMode] - Mode as recorded on the evidence row
/// * [effectiveMode]
/// * [admittedInProfile]
/// * [providerEvidenceCount]
@BuiltValue()
abstract class AlumniOutcomesJourneyRowDto
    implements
        Built<AlumniOutcomesJourneyRowDto, AlumniOutcomesJourneyRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'journey')
  String get journey;

  @BuiltValueField(wireName: r'surface')
  String get surface;

  /// Mode as recorded on the evidence row
  @BuiltValueField(wireName: r'declared_mode')
  String get declaredMode;

  @BuiltValueField(wireName: r'effective_mode')
  AlumniOutcomesJourneyRowDtoEffectiveModeEnum get effectiveMode;
  // enum effectiveModeEnum {  CONNECTED_ONLY,  SIGNED_CACHE,  };

  @BuiltValueField(wireName: r'admitted_in_profile')
  String? get admittedInProfile;

  @BuiltValueField(wireName: r'provider_evidence_count')
  num get providerEvidenceCount;

  AlumniOutcomesJourneyRowDto._();

  factory AlumniOutcomesJourneyRowDto([
    void updates(AlumniOutcomesJourneyRowDtoBuilder b),
  ]) = _$AlumniOutcomesJourneyRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesJourneyRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesJourneyRowDto> get serializer =>
      _$AlumniOutcomesJourneyRowDtoSerializer();
}

class _$AlumniOutcomesJourneyRowDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesJourneyRowDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesJourneyRowDto,
    _$AlumniOutcomesJourneyRowDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesJourneyRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesJourneyRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'journey';
    yield serializers.serialize(
      object.journey,
      specifiedType: const FullType(String),
    );
    yield r'surface';
    yield serializers.serialize(
      object.surface,
      specifiedType: const FullType(String),
    );
    yield r'declared_mode';
    yield serializers.serialize(
      object.declaredMode,
      specifiedType: const FullType(String),
    );
    yield r'effective_mode';
    yield serializers.serialize(
      object.effectiveMode,
      specifiedType: const FullType(
        AlumniOutcomesJourneyRowDtoEffectiveModeEnum,
      ),
    );
    yield r'admitted_in_profile';
    yield object.admittedInProfile == null
        ? null
        : serializers.serialize(
            object.admittedInProfile,
            specifiedType: const FullType.nullable(String),
          );
    yield r'provider_evidence_count';
    yield serializers.serialize(
      object.providerEvidenceCount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesJourneyRowDto object, {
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
    required AlumniOutcomesJourneyRowDtoBuilder result,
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
        case r'journey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.journey = valueDes;
          break;
        case r'surface':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.surface = valueDes;
          break;
        case r'declared_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.declaredMode = valueDes;
          break;
        case r'effective_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesJourneyRowDtoEffectiveModeEnum,
                    ),
                  )
                  as AlumniOutcomesJourneyRowDtoEffectiveModeEnum;
          result.effectiveMode = valueDes;
          break;
        case r'admitted_in_profile':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.admittedInProfile = valueDes;
          break;
        case r'provider_evidence_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.providerEvidenceCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesJourneyRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesJourneyRowDtoBuilder();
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

class AlumniOutcomesJourneyRowDtoEffectiveModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONNECTED_ONLY')
  static const AlumniOutcomesJourneyRowDtoEffectiveModeEnum CONNECTED_ONLY =
      _$alumniOutcomesJourneyRowDtoEffectiveModeEnum_CONNECTED_ONLY;
  @BuiltValueEnumConst(wireName: r'SIGNED_CACHE')
  static const AlumniOutcomesJourneyRowDtoEffectiveModeEnum SIGNED_CACHE =
      _$alumniOutcomesJourneyRowDtoEffectiveModeEnum_SIGNED_CACHE;

  static Serializer<AlumniOutcomesJourneyRowDtoEffectiveModeEnum>
  get serializer => _$alumniOutcomesJourneyRowDtoEffectiveModeEnumSerializer;

  const AlumniOutcomesJourneyRowDtoEffectiveModeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniOutcomesJourneyRowDtoEffectiveModeEnum> get values =>
      _$alumniOutcomesJourneyRowDtoEffectiveModeEnumValues;
  static AlumniOutcomesJourneyRowDtoEffectiveModeEnum valueOf(String name) =>
      _$alumniOutcomesJourneyRowDtoEffectiveModeEnumValueOf(name);
}
