//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'approve_result_mark_dto.g.dart';

/// ApproveResultMarkDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [conflictCheck] - Actor attests no conflict with the script or learner
@BuiltValue()
abstract class ApproveResultMarkDto
    implements Built<ApproveResultMarkDto, ApproveResultMarkDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Actor attests no conflict with the script or learner
  @BuiltValueField(wireName: r'conflict_check')
  ApproveResultMarkDtoConflictCheckEnum get conflictCheck;
  // enum conflictCheckEnum {  clear,  };

  ApproveResultMarkDto._();

  factory ApproveResultMarkDto([void updates(ApproveResultMarkDtoBuilder b)]) =
      _$ApproveResultMarkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApproveResultMarkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApproveResultMarkDto> get serializer =>
      _$ApproveResultMarkDtoSerializer();
}

class _$ApproveResultMarkDtoSerializer
    implements PrimitiveSerializer<ApproveResultMarkDto> {
  @override
  final Iterable<Type> types = const [
    ApproveResultMarkDto,
    _$ApproveResultMarkDto,
  ];

  @override
  final String wireName = r'ApproveResultMarkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApproveResultMarkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'conflict_check';
    yield serializers.serialize(
      object.conflictCheck,
      specifiedType: const FullType(ApproveResultMarkDtoConflictCheckEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApproveResultMarkDto object, {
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
    required ApproveResultMarkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'conflict_check':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApproveResultMarkDtoConflictCheckEnum,
                    ),
                  )
                  as ApproveResultMarkDtoConflictCheckEnum;
          result.conflictCheck = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApproveResultMarkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApproveResultMarkDtoBuilder();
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

class ApproveResultMarkDtoConflictCheckEnum extends EnumClass {
  /// Actor attests no conflict with the script or learner
  @BuiltValueEnumConst(wireName: r'clear')
  static const ApproveResultMarkDtoConflictCheckEnum clear =
      _$approveResultMarkDtoConflictCheckEnum_clear;

  static Serializer<ApproveResultMarkDtoConflictCheckEnum> get serializer =>
      _$approveResultMarkDtoConflictCheckEnumSerializer;

  const ApproveResultMarkDtoConflictCheckEnum._(String name) : super(name);

  static BuiltSet<ApproveResultMarkDtoConflictCheckEnum> get values =>
      _$approveResultMarkDtoConflictCheckEnumValues;
  static ApproveResultMarkDtoConflictCheckEnum valueOf(String name) =>
      _$approveResultMarkDtoConflictCheckEnumValueOf(name);
}
