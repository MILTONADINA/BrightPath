//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/cohort_profiles_locale_checks_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_locale_journey_dto.g.dart';

/// CohortProfilesLocaleJourneyDto
///
/// Properties:
/// * [journey] - Critical journey id, e.g. login, recovery
/// * [checks]
/// * [evidenceRef]
@BuiltValue()
abstract class CohortProfilesLocaleJourneyDto
    implements
        Built<
          CohortProfilesLocaleJourneyDto,
          CohortProfilesLocaleJourneyDtoBuilder
        > {
  /// Critical journey id, e.g. login, recovery
  @BuiltValueField(wireName: r'journey')
  String get journey;

  @BuiltValueField(wireName: r'checks')
  CohortProfilesLocaleChecksDto get checks;

  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  CohortProfilesLocaleJourneyDto._();

  factory CohortProfilesLocaleJourneyDto([
    void updates(CohortProfilesLocaleJourneyDtoBuilder b),
  ]) = _$CohortProfilesLocaleJourneyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesLocaleJourneyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesLocaleJourneyDto> get serializer =>
      _$CohortProfilesLocaleJourneyDtoSerializer();
}

class _$CohortProfilesLocaleJourneyDtoSerializer
    implements PrimitiveSerializer<CohortProfilesLocaleJourneyDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesLocaleJourneyDto,
    _$CohortProfilesLocaleJourneyDto,
  ];

  @override
  final String wireName = r'CohortProfilesLocaleJourneyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesLocaleJourneyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'journey';
    yield serializers.serialize(
      object.journey,
      specifiedType: const FullType(String),
    );
    yield r'checks';
    yield serializers.serialize(
      object.checks,
      specifiedType: const FullType(CohortProfilesLocaleChecksDto),
    );
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesLocaleJourneyDto object, {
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
    required CohortProfilesLocaleJourneyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'journey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.journey = valueDes;
          break;
        case r'checks':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesLocaleChecksDto,
                    ),
                  )
                  as CohortProfilesLocaleChecksDto;
          result.checks.replace(valueDes);
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesLocaleJourneyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesLocaleJourneyDtoBuilder();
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
