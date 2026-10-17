//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timesheet_prepare_dto.g.dart';

/// TimesheetPrepareDto
///
/// Properties:
/// * [staffId]
/// * [periodStart] - First day of the period
/// * [periodEnd] - Last day of the period (at most 62 days)
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class TimesheetPrepareDto
    implements Built<TimesheetPrepareDto, TimesheetPrepareDtoBuilder> {
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// First day of the period
  @BuiltValueField(wireName: r'period_start')
  String get periodStart;

  /// Last day of the period (at most 62 days)
  @BuiltValueField(wireName: r'period_end')
  String get periodEnd;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TimesheetPrepareDto._();

  factory TimesheetPrepareDto([void updates(TimesheetPrepareDtoBuilder b)]) =
      _$TimesheetPrepareDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimesheetPrepareDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimesheetPrepareDto> get serializer =>
      _$TimesheetPrepareDtoSerializer();
}

class _$TimesheetPrepareDtoSerializer
    implements PrimitiveSerializer<TimesheetPrepareDto> {
  @override
  final Iterable<Type> types = const [
    TimesheetPrepareDto,
    _$TimesheetPrepareDto,
  ];

  @override
  final String wireName = r'TimesheetPrepareDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimesheetPrepareDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'period_start';
    yield serializers.serialize(
      object.periodStart,
      specifiedType: const FullType(String),
    );
    yield r'period_end';
    yield serializers.serialize(
      object.periodEnd,
      specifiedType: const FullType(String),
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
    TimesheetPrepareDto object, {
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
    required TimesheetPrepareDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'period_start':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.periodStart = valueDes;
          break;
        case r'period_end':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.periodEnd = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  TimesheetPrepareDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimesheetPrepareDtoBuilder();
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
