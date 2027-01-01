//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/retention_rule_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'retention_rule_state_dto.g.dart';

/// RetentionRuleStateDto
///
/// Properties:
/// * [live]
/// * [versions]
@BuiltValue()
abstract class RetentionRuleStateDto
    implements Built<RetentionRuleStateDto, RetentionRuleStateDtoBuilder> {
  @BuiltValueField(wireName: r'live')
  RetentionRuleViewDto? get live;

  @BuiltValueField(wireName: r'versions')
  BuiltList<RetentionRuleViewDto> get versions;

  RetentionRuleStateDto._();

  factory RetentionRuleStateDto(
      [void updates(RetentionRuleStateDtoBuilder b)]) = _$RetentionRuleStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RetentionRuleStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RetentionRuleStateDto> get serializer =>
      _$RetentionRuleStateDtoSerializer();
}

class _$RetentionRuleStateDtoSerializer
    implements PrimitiveSerializer<RetentionRuleStateDto> {
  @override
  final Iterable<Type> types = const [
    RetentionRuleStateDto,
    _$RetentionRuleStateDto
  ];

  @override
  final String wireName = r'RetentionRuleStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RetentionRuleStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'live';
    yield object.live == null
        ? null
        : serializers.serialize(
            object.live,
            specifiedType: const FullType.nullable(RetentionRuleViewDto),
          );
    yield r'versions';
    yield serializers.serialize(
      object.versions,
      specifiedType:
          const FullType(BuiltList, [FullType(RetentionRuleViewDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RetentionRuleStateDto object, {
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
    required RetentionRuleStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'live':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(RetentionRuleViewDto),
          ) as RetentionRuleViewDto?;
          if (valueDes == null) continue;
          result.live.replace(valueDes);
          break;
        case r'versions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(RetentionRuleViewDto)]),
          ) as BuiltList<RetentionRuleViewDto>;
          result.versions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RetentionRuleStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RetentionRuleStateDtoBuilder();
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
