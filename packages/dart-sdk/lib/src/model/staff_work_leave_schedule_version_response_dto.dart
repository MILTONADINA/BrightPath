//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_schedule_version_response_dto.g.dart';

/// StaffWorkLeaveScheduleVersionResponseDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [version]
/// * [effectiveFrom]
/// * [state]
/// * [priorVersionId]
/// * [noticeRequired]
/// * [noticeRef]
/// * [recordKind]
@BuiltValue()
abstract class StaffWorkLeaveScheduleVersionResponseDto
    implements
        Built<
          StaffWorkLeaveScheduleVersionResponseDto,
          StaffWorkLeaveScheduleVersionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'prior_version_id')
  String? get priorVersionId;

  @BuiltValueField(wireName: r'notice_required')
  bool get noticeRequired;

  @BuiltValueField(wireName: r'notice_ref')
  String? get noticeRef;

  @BuiltValueField(wireName: r'record_kind')
  StaffWorkLeaveScheduleVersionResponseDtoRecordKindEnum get recordKind;
  // enum recordKindEnum {  SCHEDULED,  };

  StaffWorkLeaveScheduleVersionResponseDto._();

  factory StaffWorkLeaveScheduleVersionResponseDto([
    void updates(StaffWorkLeaveScheduleVersionResponseDtoBuilder b),
  ]) = _$StaffWorkLeaveScheduleVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveScheduleVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveScheduleVersionResponseDto> get serializer =>
      _$StaffWorkLeaveScheduleVersionResponseDtoSerializer();
}

class _$StaffWorkLeaveScheduleVersionResponseDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveScheduleVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveScheduleVersionResponseDto,
    _$StaffWorkLeaveScheduleVersionResponseDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveScheduleVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveScheduleVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'prior_version_id';
    yield object.priorVersionId == null
        ? null
        : serializers.serialize(
            object.priorVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notice_required';
    yield serializers.serialize(
      object.noticeRequired,
      specifiedType: const FullType(bool),
    );
    yield r'notice_ref';
    yield object.noticeRef == null
        ? null
        : serializers.serialize(
            object.noticeRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'record_kind';
    yield serializers.serialize(
      object.recordKind,
      specifiedType: const FullType(
        StaffWorkLeaveScheduleVersionResponseDtoRecordKindEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveScheduleVersionResponseDto object, {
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
    required StaffWorkLeaveScheduleVersionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.effectiveFrom = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'prior_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.priorVersionId = valueDes;
          break;
        case r'notice_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.noticeRequired = valueDes;
          break;
        case r'notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.noticeRef = valueDes;
          break;
        case r'record_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffWorkLeaveScheduleVersionResponseDtoRecordKindEnum,
                    ),
                  )
                  as StaffWorkLeaveScheduleVersionResponseDtoRecordKindEnum;
          result.recordKind = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveScheduleVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveScheduleVersionResponseDtoBuilder();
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

class StaffWorkLeaveScheduleVersionResponseDtoRecordKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHEDULED')
  static const StaffWorkLeaveScheduleVersionResponseDtoRecordKindEnum
  SCHEDULED =
      _$staffWorkLeaveScheduleVersionResponseDtoRecordKindEnum_SCHEDULED;

  static Serializer<StaffWorkLeaveScheduleVersionResponseDtoRecordKindEnum>
  get serializer =>
      _$staffWorkLeaveScheduleVersionResponseDtoRecordKindEnumSerializer;

  const StaffWorkLeaveScheduleVersionResponseDtoRecordKindEnum._(String name)
    : super(name);

  static BuiltSet<StaffWorkLeaveScheduleVersionResponseDtoRecordKindEnum>
  get values => _$staffWorkLeaveScheduleVersionResponseDtoRecordKindEnumValues;
  static StaffWorkLeaveScheduleVersionResponseDtoRecordKindEnum valueOf(
    String name,
  ) => _$staffWorkLeaveScheduleVersionResponseDtoRecordKindEnumValueOf(name);
}
