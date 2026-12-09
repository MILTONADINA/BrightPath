//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_utilization_sources_dto.g.dart';

/// TimetableUtilizationSourcesDto
///
/// Properties:
/// * [publishedVersionId]
/// * [publishedVersionNo]
/// * [publishedPolicyVersionId]
/// * [currentPolicyVersionId]
/// * [pointerVersion]
@BuiltValue()
abstract class TimetableUtilizationSourcesDto
    implements
        Built<
          TimetableUtilizationSourcesDto,
          TimetableUtilizationSourcesDtoBuilder
        > {
  @BuiltValueField(wireName: r'published_version_id')
  String? get publishedVersionId;

  @BuiltValueField(wireName: r'published_version_no')
  int? get publishedVersionNo;

  @BuiltValueField(wireName: r'published_policy_version_id')
  String? get publishedPolicyVersionId;

  @BuiltValueField(wireName: r'current_policy_version_id')
  String? get currentPolicyVersionId;

  @BuiltValueField(wireName: r'pointer_version')
  int? get pointerVersion;

  TimetableUtilizationSourcesDto._();

  factory TimetableUtilizationSourcesDto([
    void updates(TimetableUtilizationSourcesDtoBuilder b),
  ]) = _$TimetableUtilizationSourcesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableUtilizationSourcesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableUtilizationSourcesDto> get serializer =>
      _$TimetableUtilizationSourcesDtoSerializer();
}

class _$TimetableUtilizationSourcesDtoSerializer
    implements PrimitiveSerializer<TimetableUtilizationSourcesDto> {
  @override
  final Iterable<Type> types = const [
    TimetableUtilizationSourcesDto,
    _$TimetableUtilizationSourcesDto,
  ];

  @override
  final String wireName = r'TimetableUtilizationSourcesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableUtilizationSourcesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'published_version_id';
    yield object.publishedVersionId == null
        ? null
        : serializers.serialize(
            object.publishedVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'published_version_no';
    yield object.publishedVersionNo == null
        ? null
        : serializers.serialize(
            object.publishedVersionNo,
            specifiedType: const FullType.nullable(int),
          );
    yield r'published_policy_version_id';
    yield object.publishedPolicyVersionId == null
        ? null
        : serializers.serialize(
            object.publishedPolicyVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'current_policy_version_id';
    yield object.currentPolicyVersionId == null
        ? null
        : serializers.serialize(
            object.currentPolicyVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pointer_version';
    yield object.pointerVersion == null
        ? null
        : serializers.serialize(
            object.pointerVersion,
            specifiedType: const FullType.nullable(int),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableUtilizationSourcesDto object, {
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
    required TimetableUtilizationSourcesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'published_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publishedVersionId = valueDes;
          break;
        case r'published_version_no':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.publishedVersionNo = valueDes;
          break;
        case r'published_policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publishedPolicyVersionId = valueDes;
          break;
        case r'current_policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currentPolicyVersionId = valueDes;
          break;
        case r'pointer_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.pointerVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableUtilizationSourcesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableUtilizationSourcesDtoBuilder();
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
