//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_hearing_outcome_dto.g.dart';

/// RecordHearingOutcomeDto
///
/// Properties:
/// * [decision] - Decision made at hearing
/// * [notes] - Notes on the decision
/// * [sanctionRecommended] - Sanction recommended
@BuiltValue()
abstract class RecordHearingOutcomeDto
    implements Built<RecordHearingOutcomeDto, RecordHearingOutcomeDtoBuilder> {
  /// Decision made at hearing
  @BuiltValueField(wireName: r'decision')
  String get decision;

  /// Notes on the decision
  @BuiltValueField(wireName: r'notes')
  String get notes;

  /// Sanction recommended
  @BuiltValueField(wireName: r'sanctionRecommended')
  String? get sanctionRecommended;

  RecordHearingOutcomeDto._();

  factory RecordHearingOutcomeDto([
    void updates(RecordHearingOutcomeDtoBuilder b),
  ]) = _$RecordHearingOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordHearingOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordHearingOutcomeDto> get serializer =>
      _$RecordHearingOutcomeDtoSerializer();
}

class _$RecordHearingOutcomeDtoSerializer
    implements PrimitiveSerializer<RecordHearingOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    RecordHearingOutcomeDto,
    _$RecordHearingOutcomeDto,
  ];

  @override
  final String wireName = r'RecordHearingOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordHearingOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(String),
    );
    yield r'notes';
    yield serializers.serialize(
      object.notes,
      specifiedType: const FullType(String),
    );
    if (object.sanctionRecommended != null) {
      yield r'sanctionRecommended';
      yield serializers.serialize(
        object.sanctionRecommended,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordHearingOutcomeDto object, {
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
    required RecordHearingOutcomeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decision = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'sanctionRecommended':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sanctionRecommended = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordHearingOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordHearingOutcomeDtoBuilder();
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
