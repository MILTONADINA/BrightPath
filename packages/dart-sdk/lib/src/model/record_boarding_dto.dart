//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boarding_dto.g.dart';

/// RecordBoardingDto
///
/// Properties:
/// * [eventId] - Client-generated event id; replaying it returns the recorded event
/// * [studentId]
/// * [capturedAt]
/// * [locationPresent] - Whether a location was captured; coordinates are never sent
/// * [stopLabel] - Coarse stop label only
@BuiltValue()
abstract class RecordBoardingDto
    implements Built<RecordBoardingDto, RecordBoardingDtoBuilder> {
  /// Client-generated event id; replaying it returns the recorded event
  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'captured_at')
  String get capturedAt;

  /// Whether a location was captured; coordinates are never sent
  @BuiltValueField(wireName: r'location_present')
  bool? get locationPresent;

  /// Coarse stop label only
  @BuiltValueField(wireName: r'stop_label')
  String? get stopLabel;

  RecordBoardingDto._();

  factory RecordBoardingDto([void updates(RecordBoardingDtoBuilder b)]) =
      _$RecordBoardingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoardingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoardingDto> get serializer =>
      _$RecordBoardingDtoSerializer();
}

class _$RecordBoardingDtoSerializer
    implements PrimitiveSerializer<RecordBoardingDto> {
  @override
  final Iterable<Type> types = const [RecordBoardingDto, _$RecordBoardingDto];

  @override
  final String wireName = r'RecordBoardingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoardingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'captured_at';
    yield serializers.serialize(
      object.capturedAt,
      specifiedType: const FullType(String),
    );
    if (object.locationPresent != null) {
      yield r'location_present';
      yield serializers.serialize(
        object.locationPresent,
        specifiedType: const FullType(bool),
      );
    }
    if (object.stopLabel != null) {
      yield r'stop_label';
      yield serializers.serialize(
        object.stopLabel,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoardingDto object, {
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
    required RecordBoardingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'captured_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.capturedAt = valueDes;
          break;
        case r'location_present':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.locationPresent = valueDes;
          break;
        case r'stop_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stopLabel = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoardingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoardingDtoBuilder();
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
