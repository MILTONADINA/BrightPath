//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'register_correction_view_dto.g.dart';

/// RegisterCorrectionViewDto
///
/// Properties:
/// * [correctionId]
/// * [recordId]
/// * [studentId]
/// * [intentId]
/// * [versionNo]
/// * [status]
/// * [previousStatus] - The mark this version superseded
/// * [reason]
/// * [correctedBy]
/// * [correctedAt]
@BuiltValue()
abstract class RegisterCorrectionViewDto
    implements
        Built<RegisterCorrectionViewDto, RegisterCorrectionViewDtoBuilder> {
  @BuiltValueField(wireName: r'correction_id')
  String get correctionId;

  @BuiltValueField(wireName: r'record_id')
  String get recordId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'status')
  RegisterCorrectionViewDtoStatusEnum get status;
  // enum statusEnum {  present,  absent,  late,  excused,  half_day,  };

  /// The mark this version superseded
  @BuiltValueField(wireName: r'previous_status')
  String get previousStatus;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'corrected_by')
  String get correctedBy;

  @BuiltValueField(wireName: r'corrected_at')
  DateTime get correctedAt;

  RegisterCorrectionViewDto._();

  factory RegisterCorrectionViewDto(
          [void updates(RegisterCorrectionViewDtoBuilder b)]) =
      _$RegisterCorrectionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegisterCorrectionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegisterCorrectionViewDto> get serializer =>
      _$RegisterCorrectionViewDtoSerializer();
}

class _$RegisterCorrectionViewDtoSerializer
    implements PrimitiveSerializer<RegisterCorrectionViewDto> {
  @override
  final Iterable<Type> types = const [
    RegisterCorrectionViewDto,
    _$RegisterCorrectionViewDto
  ];

  @override
  final String wireName = r'RegisterCorrectionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegisterCorrectionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'correction_id';
    yield serializers.serialize(
      object.correctionId,
      specifiedType: const FullType(String),
    );
    yield r'record_id';
    yield serializers.serialize(
      object.recordId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RegisterCorrectionViewDtoStatusEnum),
    );
    yield r'previous_status';
    yield serializers.serialize(
      object.previousStatus,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'corrected_by';
    yield serializers.serialize(
      object.correctedBy,
      specifiedType: const FullType(String),
    );
    yield r'corrected_at';
    yield serializers.serialize(
      object.correctedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RegisterCorrectionViewDto object, {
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
    required RegisterCorrectionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'correction_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.correctionId = valueDes;
          break;
        case r'record_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recordId = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RegisterCorrectionViewDtoStatusEnum),
          ) as RegisterCorrectionViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'previous_status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.previousStatus = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'corrected_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.correctedBy = valueDes;
          break;
        case r'corrected_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.correctedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegisterCorrectionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegisterCorrectionViewDtoBuilder();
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

class RegisterCorrectionViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'present')
  static const RegisterCorrectionViewDtoStatusEnum present =
      _$registerCorrectionViewDtoStatusEnum_present;
  @BuiltValueEnumConst(wireName: r'absent')
  static const RegisterCorrectionViewDtoStatusEnum absent =
      _$registerCorrectionViewDtoStatusEnum_absent;
  @BuiltValueEnumConst(wireName: r'late')
  static const RegisterCorrectionViewDtoStatusEnum late_ =
      _$registerCorrectionViewDtoStatusEnum_late_;
  @BuiltValueEnumConst(wireName: r'excused')
  static const RegisterCorrectionViewDtoStatusEnum excused =
      _$registerCorrectionViewDtoStatusEnum_excused;
  @BuiltValueEnumConst(wireName: r'half_day')
  static const RegisterCorrectionViewDtoStatusEnum halfDay =
      _$registerCorrectionViewDtoStatusEnum_halfDay;

  static Serializer<RegisterCorrectionViewDtoStatusEnum> get serializer =>
      _$registerCorrectionViewDtoStatusEnumSerializer;

  const RegisterCorrectionViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RegisterCorrectionViewDtoStatusEnum> get values =>
      _$registerCorrectionViewDtoStatusEnumValues;
  static RegisterCorrectionViewDtoStatusEnum valueOf(String name) =>
      _$registerCorrectionViewDtoStatusEnumValueOf(name);
}
