//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_feeding_log_dto.g.dart';

/// RecordFeedingLogDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [feedingTime] - Feeding time in ISO 8601 format
/// * [mealType] - Type of meal (e.g. breakfast, lunch, snack)
/// * [foodItems] - Food items consumed
/// * [amountConsumed] - Amount consumed
/// * [notes] - Additional notes
/// * [logDate] - Log date in ISO 8601 format
/// * [amountEaten] - Amount eaten
@BuiltValue()
abstract class RecordFeedingLogDto
    implements Built<RecordFeedingLogDto, RecordFeedingLogDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Feeding time in ISO 8601 format
  @BuiltValueField(wireName: r'feeding_time')
  String get feedingTime;

  /// Type of meal (e.g. breakfast, lunch, snack)
  @BuiltValueField(wireName: r'meal_type')
  String get mealType;

  /// Food items consumed
  @BuiltValueField(wireName: r'food_items')
  String? get foodItems;

  /// Amount consumed
  @BuiltValueField(wireName: r'amount_consumed')
  String? get amountConsumed;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Log date in ISO 8601 format
  @BuiltValueField(wireName: r'log_date')
  String get logDate;

  /// Amount eaten
  @BuiltValueField(wireName: r'amount_eaten')
  String? get amountEaten;

  RecordFeedingLogDto._();

  factory RecordFeedingLogDto([void updates(RecordFeedingLogDtoBuilder b)]) =
      _$RecordFeedingLogDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordFeedingLogDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordFeedingLogDto> get serializer =>
      _$RecordFeedingLogDtoSerializer();
}

class _$RecordFeedingLogDtoSerializer
    implements PrimitiveSerializer<RecordFeedingLogDto> {
  @override
  final Iterable<Type> types = const [
    RecordFeedingLogDto,
    _$RecordFeedingLogDto,
  ];

  @override
  final String wireName = r'RecordFeedingLogDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordFeedingLogDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'feeding_time';
    yield serializers.serialize(
      object.feedingTime,
      specifiedType: const FullType(String),
    );
    yield r'meal_type';
    yield serializers.serialize(
      object.mealType,
      specifiedType: const FullType(String),
    );
    if (object.foodItems != null) {
      yield r'food_items';
      yield serializers.serialize(
        object.foodItems,
        specifiedType: const FullType(String),
      );
    }
    if (object.amountConsumed != null) {
      yield r'amount_consumed';
      yield serializers.serialize(
        object.amountConsumed,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    yield r'log_date';
    yield serializers.serialize(
      object.logDate,
      specifiedType: const FullType(String),
    );
    if (object.amountEaten != null) {
      yield r'amount_eaten';
      yield serializers.serialize(
        object.amountEaten,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordFeedingLogDto object, {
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
    required RecordFeedingLogDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'feeding_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feedingTime = valueDes;
          break;
        case r'meal_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mealType = valueDes;
          break;
        case r'food_items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.foodItems = valueDes;
          break;
        case r'amount_consumed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amountConsumed = valueDes;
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
        case r'log_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.logDate = valueDes;
          break;
        case r'amount_eaten':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amountEaten = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordFeedingLogDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordFeedingLogDtoBuilder();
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
