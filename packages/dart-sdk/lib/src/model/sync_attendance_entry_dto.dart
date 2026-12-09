//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_attendance_entry_dto.g.dart';

/// SyncAttendanceEntryDto
///
/// Properties:
/// * [studentId]
/// * [status]
@BuiltValue()
abstract class SyncAttendanceEntryDto
    implements Built<SyncAttendanceEntryDto, SyncAttendanceEntryDtoBuilder> {
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'status')
  SyncAttendanceEntryDtoStatusEnum get status;
  // enum statusEnum {  present,  absent,  late,  excused,  };

  SyncAttendanceEntryDto._();

  factory SyncAttendanceEntryDto([
    void updates(SyncAttendanceEntryDtoBuilder b),
  ]) = _$SyncAttendanceEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncAttendanceEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncAttendanceEntryDto> get serializer =>
      _$SyncAttendanceEntryDtoSerializer();
}

class _$SyncAttendanceEntryDtoSerializer
    implements PrimitiveSerializer<SyncAttendanceEntryDto> {
  @override
  final Iterable<Type> types = const [
    SyncAttendanceEntryDto,
    _$SyncAttendanceEntryDto,
  ];

  @override
  final String wireName = r'SyncAttendanceEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncAttendanceEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(SyncAttendanceEntryDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncAttendanceEntryDto object, {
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
    required SyncAttendanceEntryDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncAttendanceEntryDtoStatusEnum,
                    ),
                  )
                  as SyncAttendanceEntryDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncAttendanceEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncAttendanceEntryDtoBuilder();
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

class SyncAttendanceEntryDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'present')
  static const SyncAttendanceEntryDtoStatusEnum present =
      _$syncAttendanceEntryDtoStatusEnum_present;
  @BuiltValueEnumConst(wireName: r'absent')
  static const SyncAttendanceEntryDtoStatusEnum absent =
      _$syncAttendanceEntryDtoStatusEnum_absent;
  @BuiltValueEnumConst(wireName: r'late')
  static const SyncAttendanceEntryDtoStatusEnum late_ =
      _$syncAttendanceEntryDtoStatusEnum_late_;
  @BuiltValueEnumConst(wireName: r'excused')
  static const SyncAttendanceEntryDtoStatusEnum excused =
      _$syncAttendanceEntryDtoStatusEnum_excused;

  static Serializer<SyncAttendanceEntryDtoStatusEnum> get serializer =>
      _$syncAttendanceEntryDtoStatusEnumSerializer;

  const SyncAttendanceEntryDtoStatusEnum._(String name) : super(name);

  static BuiltSet<SyncAttendanceEntryDtoStatusEnum> get values =>
      _$syncAttendanceEntryDtoStatusEnumValues;
  static SyncAttendanceEntryDtoStatusEnum valueOf(String name) =>
      _$syncAttendanceEntryDtoStatusEnumValueOf(name);
}
