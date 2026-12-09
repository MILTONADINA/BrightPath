//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_leave_request_view_dto.g.dart';

/// WorkLeaveLeaveRequestViewDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [category] - Category only; LEGACY for migrated rows
/// * [startDate]
/// * [endDate]
/// * [state]
/// * [days] - Exact decimal days
/// * [leaveTypeCode] - Present for the requester (SELF) only
/// * [reason] - Present for the requester (SELF) only
@BuiltValue()
abstract class WorkLeaveLeaveRequestViewDto
    implements
        Built<
          WorkLeaveLeaveRequestViewDto,
          WorkLeaveLeaveRequestViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Category only; LEGACY for migrated rows
  @BuiltValueField(wireName: r'category')
  String get category;

  @BuiltValueField(wireName: r'start_date')
  Date get startDate;

  @BuiltValueField(wireName: r'end_date')
  Date get endDate;

  @BuiltValueField(wireName: r'state')
  WorkLeaveLeaveRequestViewDtoStateEnum get state;
  // enum stateEnum {  REQUESTED,  APPROVED,  PARTLY_APPROVED,  REJECTED,  CANCELLED,  APPEALED,  };

  /// Exact decimal days
  @BuiltValueField(wireName: r'days')
  String get days;

  /// Present for the requester (SELF) only
  @BuiltValueField(wireName: r'leave_type_code')
  String? get leaveTypeCode;

  /// Present for the requester (SELF) only
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  WorkLeaveLeaveRequestViewDto._();

  factory WorkLeaveLeaveRequestViewDto([
    void updates(WorkLeaveLeaveRequestViewDtoBuilder b),
  ]) = _$WorkLeaveLeaveRequestViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveLeaveRequestViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveLeaveRequestViewDto> get serializer =>
      _$WorkLeaveLeaveRequestViewDtoSerializer();
}

class _$WorkLeaveLeaveRequestViewDtoSerializer
    implements PrimitiveSerializer<WorkLeaveLeaveRequestViewDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveLeaveRequestViewDto,
    _$WorkLeaveLeaveRequestViewDto,
  ];

  @override
  final String wireName = r'WorkLeaveLeaveRequestViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveLeaveRequestViewDto object, {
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
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(Date),
    );
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(Date),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(WorkLeaveLeaveRequestViewDtoStateEnum),
    );
    yield r'days';
    yield serializers.serialize(
      object.days,
      specifiedType: const FullType(String),
    );
    if (object.leaveTypeCode != null) {
      yield r'leave_type_code';
      yield serializers.serialize(
        object.leaveTypeCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveLeaveRequestViewDto object, {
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
    required WorkLeaveLeaveRequestViewDtoBuilder result,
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
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.endDate = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkLeaveLeaveRequestViewDtoStateEnum,
                    ),
                  )
                  as WorkLeaveLeaveRequestViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.days = valueDes;
          break;
        case r'leave_type_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaveTypeCode = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
  WorkLeaveLeaveRequestViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveLeaveRequestViewDtoBuilder();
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

class WorkLeaveLeaveRequestViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REQUESTED')
  static const WorkLeaveLeaveRequestViewDtoStateEnum REQUESTED =
      _$workLeaveLeaveRequestViewDtoStateEnum_REQUESTED;
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const WorkLeaveLeaveRequestViewDtoStateEnum APPROVED =
      _$workLeaveLeaveRequestViewDtoStateEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'PARTLY_APPROVED')
  static const WorkLeaveLeaveRequestViewDtoStateEnum PARTLY_APPROVED =
      _$workLeaveLeaveRequestViewDtoStateEnum_PARTLY_APPROVED;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const WorkLeaveLeaveRequestViewDtoStateEnum REJECTED =
      _$workLeaveLeaveRequestViewDtoStateEnum_REJECTED;
  @BuiltValueEnumConst(wireName: r'CANCELLED')
  static const WorkLeaveLeaveRequestViewDtoStateEnum CANCELLED =
      _$workLeaveLeaveRequestViewDtoStateEnum_CANCELLED;
  @BuiltValueEnumConst(wireName: r'APPEALED')
  static const WorkLeaveLeaveRequestViewDtoStateEnum APPEALED =
      _$workLeaveLeaveRequestViewDtoStateEnum_APPEALED;

  static Serializer<WorkLeaveLeaveRequestViewDtoStateEnum> get serializer =>
      _$workLeaveLeaveRequestViewDtoStateEnumSerializer;

  const WorkLeaveLeaveRequestViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<WorkLeaveLeaveRequestViewDtoStateEnum> get values =>
      _$workLeaveLeaveRequestViewDtoStateEnumValues;
  static WorkLeaveLeaveRequestViewDtoStateEnum valueOf(String name) =>
      _$workLeaveLeaveRequestViewDtoStateEnumValueOf(name);
}
