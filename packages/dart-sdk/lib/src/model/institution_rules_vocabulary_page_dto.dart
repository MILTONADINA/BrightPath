//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_rules_vocabulary_version_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_vocabulary_page_dto.g.dart';

/// InstitutionRulesVocabularyPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class InstitutionRulesVocabularyPageDto
    implements
        Built<
          InstitutionRulesVocabularyPageDto,
          InstitutionRulesVocabularyPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<InstitutionRulesVocabularyVersionResponseDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  InstitutionRulesVocabularyPageDto._();

  factory InstitutionRulesVocabularyPageDto([
    void updates(InstitutionRulesVocabularyPageDtoBuilder b),
  ]) = _$InstitutionRulesVocabularyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesVocabularyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesVocabularyPageDto> get serializer =>
      _$InstitutionRulesVocabularyPageDtoSerializer();
}

class _$InstitutionRulesVocabularyPageDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesVocabularyPageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesVocabularyPageDto,
    _$InstitutionRulesVocabularyPageDto,
  ];

  @override
  final String wireName = r'InstitutionRulesVocabularyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesVocabularyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionRulesVocabularyVersionResponseDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesVocabularyPageDto object, {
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
    required InstitutionRulesVocabularyPageDtoBuilder result,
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
                      FullType(InstitutionRulesVocabularyVersionResponseDto),
                    ]),
                  )
                  as BuiltList<InstitutionRulesVocabularyVersionResponseDto>;
          result.items.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesVocabularyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesVocabularyPageDtoBuilder();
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
