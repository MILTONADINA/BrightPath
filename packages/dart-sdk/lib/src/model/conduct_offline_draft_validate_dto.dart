//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/conduct_offline_draft_intent_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_offline_draft_validate_dto.g.dart';

/// ConductOfflineDraftValidateDto
///
/// Properties:
/// * [items]
@BuiltValue()
abstract class ConductOfflineDraftValidateDto
    implements
        Built<
          ConductOfflineDraftValidateDto,
          ConductOfflineDraftValidateDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<ConductOfflineDraftIntentDto> get items;

  ConductOfflineDraftValidateDto._();

  factory ConductOfflineDraftValidateDto([
    void updates(ConductOfflineDraftValidateDtoBuilder b),
  ]) = _$ConductOfflineDraftValidateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductOfflineDraftValidateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductOfflineDraftValidateDto> get serializer =>
      _$ConductOfflineDraftValidateDtoSerializer();
}

class _$ConductOfflineDraftValidateDtoSerializer
    implements PrimitiveSerializer<ConductOfflineDraftValidateDto> {
  @override
  final Iterable<Type> types = const [
    ConductOfflineDraftValidateDto,
    _$ConductOfflineDraftValidateDto,
  ];

  @override
  final String wireName = r'ConductOfflineDraftValidateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductOfflineDraftValidateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(ConductOfflineDraftIntentDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductOfflineDraftValidateDto object, {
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
    required ConductOfflineDraftValidateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductOfflineDraftIntentDto),
                    ]),
                  )
                  as BuiltList<ConductOfflineDraftIntentDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductOfflineDraftValidateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductOfflineDraftValidateDtoBuilder();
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
