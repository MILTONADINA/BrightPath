//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/pending_leave_request_dto_staff.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'pending_leave_request_dto.g.dart';

/// PendingLeaveRequestDto
///
/// Properties:
/// * [id]
/// * [startDate]
/// * [endDate]
/// * [leaveType]
/// * [reasonCategory]
/// * [status]
/// * [version] - Head version reviewed; send as expected_version to /decisions
/// * [createdAt]
/// * [staff]
@BuiltValue()
abstract class PendingLeaveRequestDto
    implements Built<PendingLeaveRequestDto, PendingLeaveRequestDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'start_date')
  DateTime get startDate;

  @BuiltValueField(wireName: r'end_date')
  DateTime get endDate;

  @BuiltValueField(wireName: r'leave_type')
  String get leaveType;

  @BuiltValueField(wireName: r'reason_category')
  String? get reasonCategory;

  @BuiltValueField(wireName: r'status')
  String get status;

  /// Head version reviewed; send as expected_version to /decisions
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'staff')
  PendingLeaveRequestDtoStaff? get staff;

  PendingLeaveRequestDto._();

  factory PendingLeaveRequestDto([
    void updates(PendingLeaveRequestDtoBuilder b),
  ]) = _$PendingLeaveRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PendingLeaveRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PendingLeaveRequestDto> get serializer =>
      _$PendingLeaveRequestDtoSerializer();
}

class _$PendingLeaveRequestDtoSerializer
    implements PrimitiveSerializer<PendingLeaveRequestDto> {
  @override
  final Iterable<Type> types = const [
    PendingLeaveRequestDto,
    _$PendingLeaveRequestDto,
  ];

  @override
  final String wireName = r'PendingLeaveRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PendingLeaveRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'leave_type';
    yield serializers.serialize(
      object.leaveType,
      specifiedType: const FullType(String),
    );
    yield r'reason_category';
    yield object.reasonCategory == null
        ? null
        : serializers.serialize(
            object.reasonCategory,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'staff';
    yield object.staff == null
        ? null
        : serializers.serialize(
            object.staff,
            specifiedType: const FullType.nullable(PendingLeaveRequestDtoStaff),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PendingLeaveRequestDto object, {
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
    required PendingLeaveRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'start_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.endDate = valueDes;
          break;
        case r'leave_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leaveType = valueDes;
          break;
        case r'reason_category':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.reasonCategory = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'staff':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(PendingLeaveRequestDtoStaff),
          ) as PendingLeaveRequestDtoStaff?;
          if (valueDes == null) continue;
          result.staff.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PendingLeaveRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PendingLeaveRequestDtoBuilder();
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
