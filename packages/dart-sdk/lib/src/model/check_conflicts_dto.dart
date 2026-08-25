//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'check_conflicts_dto.g.dart';

/// CheckConflictsDto
///
/// Properties:
/// * [startDate] - Check start date/time
/// * [endDate] - Check end date/time
/// * [attendees] - User/attendee IDs to check for conflicts
@BuiltValue()
abstract class CheckConflictsDto
    implements Built<CheckConflictsDto, CheckConflictsDtoBuilder> {
  /// Check start date/time
  @BuiltValueField(wireName: r'startDate')
  String get startDate;

  /// Check end date/time
  @BuiltValueField(wireName: r'endDate')
  String get endDate;

  /// User/attendee IDs to check for conflicts
  @BuiltValueField(wireName: r'attendees')
  BuiltList<String> get attendees;

  CheckConflictsDto._();

  factory CheckConflictsDto([void updates(CheckConflictsDtoBuilder b)]) =
      _$CheckConflictsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CheckConflictsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CheckConflictsDto> get serializer =>
      _$CheckConflictsDtoSerializer();
}

class _$CheckConflictsDtoSerializer
    implements PrimitiveSerializer<CheckConflictsDto> {
  @override
  final Iterable<Type> types = const [CheckConflictsDto, _$CheckConflictsDto];

  @override
  final String wireName = r'CheckConflictsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CheckConflictsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'startDate';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    yield r'endDate';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(String),
    );
    yield r'attendees';
    yield serializers.serialize(
      object.attendees,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CheckConflictsDto object, {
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
    required CheckConflictsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'startDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'endDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        case r'attendees':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.attendees.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CheckConflictsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CheckConflictsDtoBuilder();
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
