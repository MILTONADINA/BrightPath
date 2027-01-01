//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_case_list_meta_dto.g.dart';

/// CommModerationCaseListMetaDto
///
/// Properties:
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
/// * [withoutSchoolCount] - Grant approvers only: cases with no school; null when not counted
@BuiltValue()
abstract class CommModerationCaseListMetaDto
    implements
        Built<CommModerationCaseListMetaDto,
            CommModerationCaseListMetaDtoBuilder> {
  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  /// Grant approvers only: cases with no school; null when not counted
  @BuiltValueField(wireName: r'without_school_count')
  num? get withoutSchoolCount;

  CommModerationCaseListMetaDto._();

  factory CommModerationCaseListMetaDto(
          [void updates(CommModerationCaseListMetaDtoBuilder b)]) =
      _$CommModerationCaseListMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationCaseListMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationCaseListMetaDto> get serializer =>
      _$CommModerationCaseListMetaDtoSerializer();
}

class _$CommModerationCaseListMetaDtoSerializer
    implements PrimitiveSerializer<CommModerationCaseListMetaDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationCaseListMetaDto,
    _$CommModerationCaseListMetaDto
  ];

  @override
  final String wireName = r'CommModerationCaseListMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationCaseListMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    if (object.withoutSchoolCount != null) {
      yield r'without_school_count';
      yield serializers.serialize(
        object.withoutSchoolCount,
        specifiedType: const FullType.nullable(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationCaseListMetaDto object, {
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
    required CommModerationCaseListMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'without_school_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.withoutSchoolCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationCaseListMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationCaseListMetaDtoBuilder();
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
