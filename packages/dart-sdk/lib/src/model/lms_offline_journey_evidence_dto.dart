//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_journey_evidence_dto.g.dart';

/// LmsOfflineJourneyEvidenceDto
///
/// Properties:
/// * [journey]
/// * [verified]
/// * [failures]
@BuiltValue()
abstract class LmsOfflineJourneyEvidenceDto
    implements
        Built<
          LmsOfflineJourneyEvidenceDto,
          LmsOfflineJourneyEvidenceDtoBuilder
        > {
  @BuiltValueField(wireName: r'journey')
  String get journey;

  @BuiltValueField(wireName: r'verified')
  bool get verified;

  @BuiltValueField(wireName: r'failures')
  BuiltList<String> get failures;

  LmsOfflineJourneyEvidenceDto._();

  factory LmsOfflineJourneyEvidenceDto([
    void updates(LmsOfflineJourneyEvidenceDtoBuilder b),
  ]) = _$LmsOfflineJourneyEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflineJourneyEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflineJourneyEvidenceDto> get serializer =>
      _$LmsOfflineJourneyEvidenceDtoSerializer();
}

class _$LmsOfflineJourneyEvidenceDtoSerializer
    implements PrimitiveSerializer<LmsOfflineJourneyEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflineJourneyEvidenceDto,
    _$LmsOfflineJourneyEvidenceDto,
  ];

  @override
  final String wireName = r'LmsOfflineJourneyEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflineJourneyEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'journey';
    yield serializers.serialize(
      object.journey,
      specifiedType: const FullType(String),
    );
    yield r'verified';
    yield serializers.serialize(
      object.verified,
      specifiedType: const FullType(bool),
    );
    yield r'failures';
    yield serializers.serialize(
      object.failures,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflineJourneyEvidenceDto object, {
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
    required LmsOfflineJourneyEvidenceDtoBuilder result,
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
        case r'verified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.verified = valueDes;
          break;
        case r'failures':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.failures.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflineJourneyEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflineJourneyEvidenceDtoBuilder();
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
