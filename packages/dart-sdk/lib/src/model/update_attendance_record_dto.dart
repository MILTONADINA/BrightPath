//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_attendance_record_dto.g.dart';

/// UpdateAttendanceRecordDto
///
/// Properties:
/// * [date] - Updated date
/// * [sessionType] - Session type
/// * [status] - Status of the record
/// * [notes] - Notes or comments
@BuiltValue()
abstract class UpdateAttendanceRecordDto implements Built<UpdateAttendanceRecordDto, UpdateAttendanceRecordDtoBuilder> {
  /// Updated date
  @BuiltValueField(wireName: r'date')
  String? get date;

  /// Session type
  @BuiltValueField(wireName: r'session_type')
  UpdateAttendanceRecordDtoSessionTypeEnum? get sessionType;
  // enum sessionTypeEnum {  morning,  afternoon,  full_day,  lesson,  };

  /// Status of the record
  @BuiltValueField(wireName: r'status')
  UpdateAttendanceRecordDtoStatusEnum? get status;
  // enum statusEnum {  draft,  submitted,  approved,  };

  /// Notes or comments
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  UpdateAttendanceRecordDto._();

  factory UpdateAttendanceRecordDto([void updates(UpdateAttendanceRecordDtoBuilder b)]) = _$UpdateAttendanceRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAttendanceRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAttendanceRecordDto> get serializer => _$UpdateAttendanceRecordDtoSerializer();
}

class _$UpdateAttendanceRecordDtoSerializer implements PrimitiveSerializer<UpdateAttendanceRecordDto> {
  @override
  final Iterable<Type> types = const [UpdateAttendanceRecordDto, _$UpdateAttendanceRecordDto];

  @override
  final String wireName = r'UpdateAttendanceRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAttendanceRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.date != null) {
      yield r'date';
      yield serializers.serialize(
        object.date,
        specifiedType: const FullType(String),
      );
    }
    if (object.sessionType != null) {
      yield r'session_type';
      yield serializers.serialize(
        object.sessionType,
        specifiedType: const FullType(UpdateAttendanceRecordDtoSessionTypeEnum),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateAttendanceRecordDtoStatusEnum),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateAttendanceRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UpdateAttendanceRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.date = valueDes;
          break;
        case r'session_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(UpdateAttendanceRecordDtoSessionTypeEnum),
          ) as UpdateAttendanceRecordDtoSessionTypeEnum;
          result.sessionType = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(UpdateAttendanceRecordDtoStatusEnum),
          ) as UpdateAttendanceRecordDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateAttendanceRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAttendanceRecordDtoBuilder();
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

class UpdateAttendanceRecordDtoSessionTypeEnum extends EnumClass {

  /// Session type
  @BuiltValueEnumConst(wireName: r'morning')
  static const UpdateAttendanceRecordDtoSessionTypeEnum morning = _$updateAttendanceRecordDtoSessionTypeEnum_morning;
  /// Session type
  @BuiltValueEnumConst(wireName: r'afternoon')
  static const UpdateAttendanceRecordDtoSessionTypeEnum afternoon = _$updateAttendanceRecordDtoSessionTypeEnum_afternoon;
  /// Session type
  @BuiltValueEnumConst(wireName: r'full_day')
  static const UpdateAttendanceRecordDtoSessionTypeEnum fullDay = _$updateAttendanceRecordDtoSessionTypeEnum_fullDay;
  /// Session type
  @BuiltValueEnumConst(wireName: r'lesson')
  static const UpdateAttendanceRecordDtoSessionTypeEnum lesson = _$updateAttendanceRecordDtoSessionTypeEnum_lesson;

  static Serializer<UpdateAttendanceRecordDtoSessionTypeEnum> get serializer => _$updateAttendanceRecordDtoSessionTypeEnumSerializer;

  const UpdateAttendanceRecordDtoSessionTypeEnum._(String name): super(name);

  static BuiltSet<UpdateAttendanceRecordDtoSessionTypeEnum> get values => _$updateAttendanceRecordDtoSessionTypeEnumValues;
  static UpdateAttendanceRecordDtoSessionTypeEnum valueOf(String name) => _$updateAttendanceRecordDtoSessionTypeEnumValueOf(name);
}

class UpdateAttendanceRecordDtoStatusEnum extends EnumClass {

  /// Status of the record
  @BuiltValueEnumConst(wireName: r'draft')
  static const UpdateAttendanceRecordDtoStatusEnum draft = _$updateAttendanceRecordDtoStatusEnum_draft;
  /// Status of the record
  @BuiltValueEnumConst(wireName: r'submitted')
  static const UpdateAttendanceRecordDtoStatusEnum submitted = _$updateAttendanceRecordDtoStatusEnum_submitted;
  /// Status of the record
  @BuiltValueEnumConst(wireName: r'approved')
  static const UpdateAttendanceRecordDtoStatusEnum approved = _$updateAttendanceRecordDtoStatusEnum_approved;

  static Serializer<UpdateAttendanceRecordDtoStatusEnum> get serializer => _$updateAttendanceRecordDtoStatusEnumSerializer;

  const UpdateAttendanceRecordDtoStatusEnum._(String name): super(name);

  static BuiltSet<UpdateAttendanceRecordDtoStatusEnum> get values => _$updateAttendanceRecordDtoStatusEnumValues;
  static UpdateAttendanceRecordDtoStatusEnum valueOf(String name) => _$updateAttendanceRecordDtoStatusEnumValueOf(name);
}

