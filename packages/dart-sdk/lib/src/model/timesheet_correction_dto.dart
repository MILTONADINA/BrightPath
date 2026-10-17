//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/timesheet_correction_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timesheet_correction_dto.g.dart';

/// TimesheetCorrectionDto
///
/// Properties:
/// * [expectedVersion]
/// * [entries]
/// * [reason]
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class TimesheetCorrectionDto
    implements Built<TimesheetCorrectionDto, TimesheetCorrectionDtoBuilder> {
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'entries')
  BuiltList<TimesheetCorrectionEntryDto> get entries;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TimesheetCorrectionDto._();

  factory TimesheetCorrectionDto([
    void updates(TimesheetCorrectionDtoBuilder b),
  ]) = _$TimesheetCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimesheetCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimesheetCorrectionDto> get serializer =>
      _$TimesheetCorrectionDtoSerializer();
}

class _$TimesheetCorrectionDtoSerializer
    implements PrimitiveSerializer<TimesheetCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    TimesheetCorrectionDto,
    _$TimesheetCorrectionDto,
  ];

  @override
  final String wireName = r'TimesheetCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimesheetCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'entries';
    yield serializers.serialize(
      object.entries,
      specifiedType: const FullType(BuiltList, [
        FullType(TimesheetCorrectionEntryDto),
      ]),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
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
    TimesheetCorrectionDto object, {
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
    required TimesheetCorrectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        case r'entries':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(TimesheetCorrectionEntryDto),
            ]),
          ) as BuiltList<TimesheetCorrectionEntryDto>;
          result.entries.replace(valueDes);
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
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
  TimesheetCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimesheetCorrectionDtoBuilder();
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
