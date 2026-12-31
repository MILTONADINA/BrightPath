//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_approval_counts_dto.g.dart';

/// PrincipalApprovalCountsDto
///
/// Properties:
/// * [assessments]
/// * [expenses] - null unless the approval scope is tenant-wide
/// * [leaveRequests] - null when the caller holds no employment.leave.read grant
@BuiltValue()
abstract class PrincipalApprovalCountsDto
    implements
        Built<PrincipalApprovalCountsDto, PrincipalApprovalCountsDtoBuilder> {
  @BuiltValueField(wireName: r'assessments')
  int get assessments;

  /// null unless the approval scope is tenant-wide
  @BuiltValueField(wireName: r'expenses')
  int? get expenses;

  /// null when the caller holds no employment.leave.read grant
  @BuiltValueField(wireName: r'leaveRequests')
  int? get leaveRequests;

  PrincipalApprovalCountsDto._();

  factory PrincipalApprovalCountsDto(
          [void updates(PrincipalApprovalCountsDtoBuilder b)]) =
      _$PrincipalApprovalCountsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalApprovalCountsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalApprovalCountsDto> get serializer =>
      _$PrincipalApprovalCountsDtoSerializer();
}

class _$PrincipalApprovalCountsDtoSerializer
    implements PrimitiveSerializer<PrincipalApprovalCountsDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalApprovalCountsDto,
    _$PrincipalApprovalCountsDto
  ];

  @override
  final String wireName = r'PrincipalApprovalCountsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalApprovalCountsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assessments';
    yield serializers.serialize(
      object.assessments,
      specifiedType: const FullType(int),
    );
    yield r'expenses';
    yield object.expenses == null
        ? null
        : serializers.serialize(
            object.expenses,
            specifiedType: const FullType.nullable(int),
          );
    yield r'leaveRequests';
    yield object.leaveRequests == null
        ? null
        : serializers.serialize(
            object.leaveRequests,
            specifiedType: const FullType.nullable(int),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalApprovalCountsDto object, {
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
    required PrincipalApprovalCountsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assessments':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.assessments = valueDes;
          break;
        case r'expenses':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(int),
          ) as int?;
          if (valueDes == null) continue;
          result.expenses = valueDes;
          break;
        case r'leaveRequests':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(int),
          ) as int?;
          if (valueDes == null) continue;
          result.leaveRequests = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalApprovalCountsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalApprovalCountsDtoBuilder();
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
