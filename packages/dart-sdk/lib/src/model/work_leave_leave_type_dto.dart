//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_leave_type_dto.g.dart';

/// WorkLeaveLeaveTypeDto
///
/// Properties:
/// * [code]
/// * [category] - Category shown to ordinary managers and payroll
/// * [accrualDays] - Maximum accrual per accrual entry (employer-supplied)
/// * [halfDaysAllowed]
/// * [evidenceCategory] - Evidence category, if the policy requires evidence
/// * [noticeDays]
@BuiltValue()
abstract class WorkLeaveLeaveTypeDto
    implements Built<WorkLeaveLeaveTypeDto, WorkLeaveLeaveTypeDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  String get code;

  /// Category shown to ordinary managers and payroll
  @BuiltValueField(wireName: r'category')
  String get category;

  /// Maximum accrual per accrual entry (employer-supplied)
  @BuiltValueField(wireName: r'accrual_days')
  String get accrualDays;

  @BuiltValueField(wireName: r'half_days_allowed')
  bool get halfDaysAllowed;

  /// Evidence category, if the policy requires evidence
  @BuiltValueField(wireName: r'evidence_category')
  String? get evidenceCategory;

  @BuiltValueField(wireName: r'notice_days')
  num get noticeDays;

  WorkLeaveLeaveTypeDto._();

  factory WorkLeaveLeaveTypeDto([
    void updates(WorkLeaveLeaveTypeDtoBuilder b),
  ]) = _$WorkLeaveLeaveTypeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveLeaveTypeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveLeaveTypeDto> get serializer =>
      _$WorkLeaveLeaveTypeDtoSerializer();
}

class _$WorkLeaveLeaveTypeDtoSerializer
    implements PrimitiveSerializer<WorkLeaveLeaveTypeDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveLeaveTypeDto,
    _$WorkLeaveLeaveTypeDto,
  ];

  @override
  final String wireName = r'WorkLeaveLeaveTypeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveLeaveTypeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
    yield r'accrual_days';
    yield serializers.serialize(
      object.accrualDays,
      specifiedType: const FullType(String),
    );
    yield r'half_days_allowed';
    yield serializers.serialize(
      object.halfDaysAllowed,
      specifiedType: const FullType(bool),
    );
    if (object.evidenceCategory != null) {
      yield r'evidence_category';
      yield serializers.serialize(
        object.evidenceCategory,
        specifiedType: const FullType(String),
      );
    }
    yield r'notice_days';
    yield serializers.serialize(
      object.noticeDays,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveLeaveTypeDto object, {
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
    required WorkLeaveLeaveTypeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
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
        case r'accrual_days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accrualDays = valueDes;
          break;
        case r'half_days_allowed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.halfDaysAllowed = valueDes;
          break;
        case r'evidence_category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceCategory = valueDes;
          break;
        case r'notice_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.noticeDays = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveLeaveTypeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveLeaveTypeDtoBuilder();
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
