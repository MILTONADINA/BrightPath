//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_eligibility_decision_view_dto.dart';
import 'package:brightpath_api/src/model/tertiary_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_eligibility_history_page_dto.g.dart';

/// TertiaryEligibilityHistoryPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class TertiaryEligibilityHistoryPageDto
    implements
        Built<
          TertiaryEligibilityHistoryPageDto,
          TertiaryEligibilityHistoryPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryEligibilityDecisionViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  TertiaryPageMetaDto get meta;

  TertiaryEligibilityHistoryPageDto._();

  factory TertiaryEligibilityHistoryPageDto([
    void updates(TertiaryEligibilityHistoryPageDtoBuilder b),
  ]) = _$TertiaryEligibilityHistoryPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryEligibilityHistoryPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryEligibilityHistoryPageDto> get serializer =>
      _$TertiaryEligibilityHistoryPageDtoSerializer();
}

class _$TertiaryEligibilityHistoryPageDtoSerializer
    implements PrimitiveSerializer<TertiaryEligibilityHistoryPageDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryEligibilityHistoryPageDto,
    _$TertiaryEligibilityHistoryPageDto,
  ];

  @override
  final String wireName = r'TertiaryEligibilityHistoryPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryEligibilityHistoryPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryEligibilityDecisionViewDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TertiaryPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryEligibilityHistoryPageDto object, {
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
    required TertiaryEligibilityHistoryPageDtoBuilder result,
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
                      FullType(TertiaryEligibilityDecisionViewDto),
                    ]),
                  )
                  as BuiltList<TertiaryEligibilityDecisionViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TertiaryPageMetaDto),
                  )
                  as TertiaryPageMetaDto;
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
  TertiaryEligibilityHistoryPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryEligibilityHistoryPageDtoBuilder();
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
