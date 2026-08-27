//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/fee_reminder_rule_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/fee_reminder_rules_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'fee_reminder_rules_page_response_dto.g.dart';

/// FeeReminderRulesPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class FeeReminderRulesPageResponseDto
    implements
        Built<
          FeeReminderRulesPageResponseDto,
          FeeReminderRulesPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<FeeReminderRuleResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  FeeReminderRulesPageMetaDto get meta;

  FeeReminderRulesPageResponseDto._();

  factory FeeReminderRulesPageResponseDto([
    void updates(FeeReminderRulesPageResponseDtoBuilder b),
  ]) = _$FeeReminderRulesPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FeeReminderRulesPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeeReminderRulesPageResponseDto> get serializer =>
      _$FeeReminderRulesPageResponseDtoSerializer();
}

class _$FeeReminderRulesPageResponseDtoSerializer
    implements PrimitiveSerializer<FeeReminderRulesPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    FeeReminderRulesPageResponseDto,
    _$FeeReminderRulesPageResponseDto,
  ];

  @override
  final String wireName = r'FeeReminderRulesPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeeReminderRulesPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(FeeReminderRuleResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(FeeReminderRulesPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FeeReminderRulesPageResponseDto object, {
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
    required FeeReminderRulesPageResponseDtoBuilder result,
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
                      FullType(FeeReminderRuleResponseDto),
                    ]),
                  )
                  as BuiltList<FeeReminderRuleResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FeeReminderRulesPageMetaDto),
                  )
                  as FeeReminderRulesPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FeeReminderRulesPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeeReminderRulesPageResponseDtoBuilder();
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
