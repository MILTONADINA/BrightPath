//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'place_learner_dto.g.dart';

/// PlaceLearnerDto
///
/// Properties:
/// * [learnerId] - Learner to place
/// * [roomId] - Dormitory room
/// * [bedNumber] - Bed label inside the room
/// * [startDate] - Placement start date (ISO 8601 date)
/// * [reason] - Short placement reason (not welfare or health detail)
/// * [reviewNote] - Safeguarding or inclusive review note, required when the school policy asks for one
/// * [intentId] - Client intent id: one placement effect per intent (FR-012)
@BuiltValue()
abstract class PlaceLearnerDto
    implements Built<PlaceLearnerDto, PlaceLearnerDtoBuilder> {
  /// Learner to place
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Dormitory room
  @BuiltValueField(wireName: r'room_id')
  String get roomId;

  /// Bed label inside the room
  @BuiltValueField(wireName: r'bed_number')
  String get bedNumber;

  /// Placement start date (ISO 8601 date)
  @BuiltValueField(wireName: r'start_date')
  String get startDate;

  /// Short placement reason (not welfare or health detail)
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Safeguarding or inclusive review note, required when the school policy asks for one
  @BuiltValueField(wireName: r'review_note')
  String? get reviewNote;

  /// Client intent id: one placement effect per intent (FR-012)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PlaceLearnerDto._();

  factory PlaceLearnerDto([void updates(PlaceLearnerDtoBuilder b)]) =
      _$PlaceLearnerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlaceLearnerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlaceLearnerDto> get serializer =>
      _$PlaceLearnerDtoSerializer();
}

class _$PlaceLearnerDtoSerializer
    implements PrimitiveSerializer<PlaceLearnerDto> {
  @override
  final Iterable<Type> types = const [PlaceLearnerDto, _$PlaceLearnerDto];

  @override
  final String wireName = r'PlaceLearnerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlaceLearnerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'room_id';
    yield serializers.serialize(
      object.roomId,
      specifiedType: const FullType(String),
    );
    yield r'bed_number';
    yield serializers.serialize(
      object.bedNumber,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.reviewNote != null) {
      yield r'review_note';
      yield serializers.serialize(
        object.reviewNote,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlaceLearnerDto object, {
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
    required PlaceLearnerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'room_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roomId = valueDes;
          break;
        case r'bed_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bedNumber = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'review_note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewNote = valueDes;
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
  PlaceLearnerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlaceLearnerDtoBuilder();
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
