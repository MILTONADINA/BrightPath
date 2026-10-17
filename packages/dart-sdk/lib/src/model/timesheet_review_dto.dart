//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timesheet_review_dto.g.dart';

/// TimesheetReviewDto
///
/// Properties:
/// * [disputedEntries] - Disputed entries were reviewed
/// * [leaveOverlap] - Leave overlap was reviewed
/// * [unresolvedDays] - Unresolved days were reviewed and accepted as unapproved
@BuiltValue()
abstract class TimesheetReviewDto
    implements Built<TimesheetReviewDto, TimesheetReviewDtoBuilder> {
  /// Disputed entries were reviewed
  @BuiltValueField(wireName: r'disputed_entries')
  bool? get disputedEntries;

  /// Leave overlap was reviewed
  @BuiltValueField(wireName: r'leave_overlap')
  bool? get leaveOverlap;

  /// Unresolved days were reviewed and accepted as unapproved
  @BuiltValueField(wireName: r'unresolved_days')
  bool? get unresolvedDays;

  TimesheetReviewDto._();

  factory TimesheetReviewDto([void updates(TimesheetReviewDtoBuilder b)]) =
      _$TimesheetReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimesheetReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimesheetReviewDto> get serializer =>
      _$TimesheetReviewDtoSerializer();
}

class _$TimesheetReviewDtoSerializer
    implements PrimitiveSerializer<TimesheetReviewDto> {
  @override
  final Iterable<Type> types = const [TimesheetReviewDto, _$TimesheetReviewDto];

  @override
  final String wireName = r'TimesheetReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimesheetReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.disputedEntries != null) {
      yield r'disputed_entries';
      yield serializers.serialize(
        object.disputedEntries,
        specifiedType: const FullType(bool),
      );
    }
    if (object.leaveOverlap != null) {
      yield r'leave_overlap';
      yield serializers.serialize(
        object.leaveOverlap,
        specifiedType: const FullType(bool),
      );
    }
    if (object.unresolvedDays != null) {
      yield r'unresolved_days';
      yield serializers.serialize(
        object.unresolvedDays,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TimesheetReviewDto object, {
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
    required TimesheetReviewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'disputed_entries':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.disputedEntries = valueDes;
          break;
        case r'leave_overlap':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.leaveOverlap = valueDes;
          break;
        case r'unresolved_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.unresolvedDays = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimesheetReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimesheetReviewDtoBuilder();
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
