//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_membership_batch_summary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_batch_page_dto.g.dart';

/// LearnerMembershipBatchPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [complete] - True when this page is the last one (BP-PAGE-COMPLETENESS-001)
@BuiltValue()
abstract class LearnerMembershipBatchPageDto
    implements
        Built<
          LearnerMembershipBatchPageDto,
          LearnerMembershipBatchPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LearnerMembershipBatchSummaryDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// True when this page is the last one (BP-PAGE-COMPLETENESS-001)
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  LearnerMembershipBatchPageDto._();

  factory LearnerMembershipBatchPageDto([
    void updates(LearnerMembershipBatchPageDtoBuilder b),
  ]) = _$LearnerMembershipBatchPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipBatchPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipBatchPageDto> get serializer =>
      _$LearnerMembershipBatchPageDtoSerializer();
}

class _$LearnerMembershipBatchPageDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipBatchPageDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipBatchPageDto,
    _$LearnerMembershipBatchPageDto,
  ];

  @override
  final String wireName = r'LearnerMembershipBatchPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipBatchPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipBatchSummaryDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipBatchPageDto object, {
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
    required LearnerMembershipBatchPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LearnerMembershipBatchSummaryDto),
                    ]),
                  )
                  as BuiltList<LearnerMembershipBatchSummaryDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipBatchPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipBatchPageDtoBuilder();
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
