//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_message_exclusion_counts_dto.g.dart';

/// RecordBoundariesMessageExclusionCountsDto
///
/// Properties:
/// * [noAccount] - Guardians without a receiving account
/// * [noParentRoleInSchool] - Guardians without a parent role in this school
/// * [crossSchoolLearner] - Guardians linked only through a learner of another school
@BuiltValue()
abstract class RecordBoundariesMessageExclusionCountsDto
    implements
        Built<
          RecordBoundariesMessageExclusionCountsDto,
          RecordBoundariesMessageExclusionCountsDtoBuilder
        > {
  /// Guardians without a receiving account
  @BuiltValueField(wireName: r'no_account')
  num get noAccount;

  /// Guardians without a parent role in this school
  @BuiltValueField(wireName: r'no_parent_role_in_school')
  num get noParentRoleInSchool;

  /// Guardians linked only through a learner of another school
  @BuiltValueField(wireName: r'cross_school_learner')
  num get crossSchoolLearner;

  RecordBoundariesMessageExclusionCountsDto._();

  factory RecordBoundariesMessageExclusionCountsDto([
    void updates(RecordBoundariesMessageExclusionCountsDtoBuilder b),
  ]) = _$RecordBoundariesMessageExclusionCountsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesMessageExclusionCountsDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesMessageExclusionCountsDto> get serializer =>
      _$RecordBoundariesMessageExclusionCountsDtoSerializer();
}

class _$RecordBoundariesMessageExclusionCountsDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesMessageExclusionCountsDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesMessageExclusionCountsDto,
    _$RecordBoundariesMessageExclusionCountsDto,
  ];

  @override
  final String wireName = r'RecordBoundariesMessageExclusionCountsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesMessageExclusionCountsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'no_account';
    yield serializers.serialize(
      object.noAccount,
      specifiedType: const FullType(num),
    );
    yield r'no_parent_role_in_school';
    yield serializers.serialize(
      object.noParentRoleInSchool,
      specifiedType: const FullType(num),
    );
    yield r'cross_school_learner';
    yield serializers.serialize(
      object.crossSchoolLearner,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesMessageExclusionCountsDto object, {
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
    required RecordBoundariesMessageExclusionCountsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'no_account':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.noAccount = valueDes;
          break;
        case r'no_parent_role_in_school':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.noParentRoleInSchool = valueDes;
          break;
        case r'cross_school_learner':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.crossSchoolLearner = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesMessageExclusionCountsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesMessageExclusionCountsDtoBuilder();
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
