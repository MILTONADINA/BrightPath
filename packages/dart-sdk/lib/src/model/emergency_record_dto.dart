//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'emergency_record_dto.g.dart';

/// EmergencyRecordDto
///
/// Properties:
/// * [staffId]
/// * [leaveType]
/// * [startDate] - First day
/// * [endDate] - Last day
/// * [paperRef] - Paper form reference (minimum identity only)
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class EmergencyRecordDto
    implements Built<EmergencyRecordDto, EmergencyRecordDtoBuilder> {
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'leave_type')
  String get leaveType;

  /// First day
  @BuiltValueField(wireName: r'start_date')
  String get startDate;

  /// Last day
  @BuiltValueField(wireName: r'end_date')
  String get endDate;

  /// Paper form reference (minimum identity only)
  @BuiltValueField(wireName: r'paper_ref')
  String get paperRef;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  EmergencyRecordDto._();

  factory EmergencyRecordDto([void updates(EmergencyRecordDtoBuilder b)]) =
      _$EmergencyRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmergencyRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmergencyRecordDto> get serializer =>
      _$EmergencyRecordDtoSerializer();
}

class _$EmergencyRecordDtoSerializer
    implements PrimitiveSerializer<EmergencyRecordDto> {
  @override
  final Iterable<Type> types = const [EmergencyRecordDto, _$EmergencyRecordDto];

  @override
  final String wireName = r'EmergencyRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmergencyRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'leave_type';
    yield serializers.serialize(
      object.leaveType,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(String),
    );
    yield r'paper_ref';
    yield serializers.serialize(
      object.paperRef,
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
    EmergencyRecordDto object, {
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
    required EmergencyRecordDtoBuilder result,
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
        case r'leave_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leaveType = valueDes;
          break;
        case r'start_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.endDate = valueDes;
          break;
        case r'paper_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.paperRef = valueDes;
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
  EmergencyRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmergencyRecordDtoBuilder();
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
