//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_register_mark_dto.g.dart';

/// CorrectRegisterMarkDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same version
/// * [studentId]
/// * [baseVersionNo] - version_no of the mark the caller saw: 1 is the stored mark, n is correction n. A stale base is refused with ATTENDANCE_CORRECTION_CONFLICT.
/// * [baseStatus] - The mark the caller saw at base_version_no. A correction of another mark is refused with ATTENDANCE_CORRECTION_CONFLICT.
/// * [status]
/// * [reason]
@BuiltValue()
abstract class CorrectRegisterMarkDto
    implements Built<CorrectRegisterMarkDto, CorrectRegisterMarkDtoBuilder> {
  /// Client intent; a replay returns the same version
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// version_no of the mark the caller saw: 1 is the stored mark, n is correction n. A stale base is refused with ATTENDANCE_CORRECTION_CONFLICT.
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  /// The mark the caller saw at base_version_no. A correction of another mark is refused with ATTENDANCE_CORRECTION_CONFLICT.
  @BuiltValueField(wireName: r'base_status')
  CorrectRegisterMarkDtoBaseStatusEnum get baseStatus;
  // enum baseStatusEnum {  present,  absent,  late,  excused,  half_day,  };

  @BuiltValueField(wireName: r'status')
  CorrectRegisterMarkDtoStatusEnum get status;
  // enum statusEnum {  present,  absent,  late,  excused,  half_day,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  CorrectRegisterMarkDto._();

  factory CorrectRegisterMarkDto(
          [void updates(CorrectRegisterMarkDtoBuilder b)]) =
      _$CorrectRegisterMarkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectRegisterMarkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectRegisterMarkDto> get serializer =>
      _$CorrectRegisterMarkDtoSerializer();
}

class _$CorrectRegisterMarkDtoSerializer
    implements PrimitiveSerializer<CorrectRegisterMarkDto> {
  @override
  final Iterable<Type> types = const [
    CorrectRegisterMarkDto,
    _$CorrectRegisterMarkDto
  ];

  @override
  final String wireName = r'CorrectRegisterMarkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectRegisterMarkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'base_status';
    yield serializers.serialize(
      object.baseStatus,
      specifiedType: const FullType(CorrectRegisterMarkDtoBaseStatusEnum),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CorrectRegisterMarkDtoStatusEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CorrectRegisterMarkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CorrectRegisterMarkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'base_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersionNo = valueDes;
          break;
        case r'base_status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CorrectRegisterMarkDtoBaseStatusEnum),
          ) as CorrectRegisterMarkDtoBaseStatusEnum;
          result.baseStatus = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CorrectRegisterMarkDtoStatusEnum),
          ) as CorrectRegisterMarkDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CorrectRegisterMarkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectRegisterMarkDtoBuilder();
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

class CorrectRegisterMarkDtoBaseStatusEnum extends EnumClass {
  /// The mark the caller saw at base_version_no. A correction of another mark is refused with ATTENDANCE_CORRECTION_CONFLICT.
  @BuiltValueEnumConst(wireName: r'present')
  static const CorrectRegisterMarkDtoBaseStatusEnum present =
      _$correctRegisterMarkDtoBaseStatusEnum_present;

  /// The mark the caller saw at base_version_no. A correction of another mark is refused with ATTENDANCE_CORRECTION_CONFLICT.
  @BuiltValueEnumConst(wireName: r'absent')
  static const CorrectRegisterMarkDtoBaseStatusEnum absent =
      _$correctRegisterMarkDtoBaseStatusEnum_absent;

  /// The mark the caller saw at base_version_no. A correction of another mark is refused with ATTENDANCE_CORRECTION_CONFLICT.
  @BuiltValueEnumConst(wireName: r'late')
  static const CorrectRegisterMarkDtoBaseStatusEnum late_ =
      _$correctRegisterMarkDtoBaseStatusEnum_late_;

  /// The mark the caller saw at base_version_no. A correction of another mark is refused with ATTENDANCE_CORRECTION_CONFLICT.
  @BuiltValueEnumConst(wireName: r'excused')
  static const CorrectRegisterMarkDtoBaseStatusEnum excused =
      _$correctRegisterMarkDtoBaseStatusEnum_excused;

  /// The mark the caller saw at base_version_no. A correction of another mark is refused with ATTENDANCE_CORRECTION_CONFLICT.
  @BuiltValueEnumConst(wireName: r'half_day')
  static const CorrectRegisterMarkDtoBaseStatusEnum halfDay =
      _$correctRegisterMarkDtoBaseStatusEnum_halfDay;

  static Serializer<CorrectRegisterMarkDtoBaseStatusEnum> get serializer =>
      _$correctRegisterMarkDtoBaseStatusEnumSerializer;

  const CorrectRegisterMarkDtoBaseStatusEnum._(String name) : super(name);

  static BuiltSet<CorrectRegisterMarkDtoBaseStatusEnum> get values =>
      _$correctRegisterMarkDtoBaseStatusEnumValues;
  static CorrectRegisterMarkDtoBaseStatusEnum valueOf(String name) =>
      _$correctRegisterMarkDtoBaseStatusEnumValueOf(name);
}

class CorrectRegisterMarkDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'present')
  static const CorrectRegisterMarkDtoStatusEnum present =
      _$correctRegisterMarkDtoStatusEnum_present;
  @BuiltValueEnumConst(wireName: r'absent')
  static const CorrectRegisterMarkDtoStatusEnum absent =
      _$correctRegisterMarkDtoStatusEnum_absent;
  @BuiltValueEnumConst(wireName: r'late')
  static const CorrectRegisterMarkDtoStatusEnum late_ =
      _$correctRegisterMarkDtoStatusEnum_late_;
  @BuiltValueEnumConst(wireName: r'excused')
  static const CorrectRegisterMarkDtoStatusEnum excused =
      _$correctRegisterMarkDtoStatusEnum_excused;
  @BuiltValueEnumConst(wireName: r'half_day')
  static const CorrectRegisterMarkDtoStatusEnum halfDay =
      _$correctRegisterMarkDtoStatusEnum_halfDay;

  static Serializer<CorrectRegisterMarkDtoStatusEnum> get serializer =>
      _$correctRegisterMarkDtoStatusEnumSerializer;

  const CorrectRegisterMarkDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CorrectRegisterMarkDtoStatusEnum> get values =>
      _$correctRegisterMarkDtoStatusEnumValues;
  static CorrectRegisterMarkDtoStatusEnum valueOf(String name) =>
      _$correctRegisterMarkDtoStatusEnumValueOf(name);
}
