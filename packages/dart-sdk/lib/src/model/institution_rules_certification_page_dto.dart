//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_rules_certification_version_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_certification_page_dto.g.dart';

/// InstitutionRulesCertificationPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class InstitutionRulesCertificationPageDto
    implements
        Built<
          InstitutionRulesCertificationPageDto,
          InstitutionRulesCertificationPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<InstitutionRulesCertificationVersionResponseDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  InstitutionRulesCertificationPageDto._();

  factory InstitutionRulesCertificationPageDto([
    void updates(InstitutionRulesCertificationPageDtoBuilder b),
  ]) = _$InstitutionRulesCertificationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesCertificationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesCertificationPageDto> get serializer =>
      _$InstitutionRulesCertificationPageDtoSerializer();
}

class _$InstitutionRulesCertificationPageDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesCertificationPageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesCertificationPageDto,
    _$InstitutionRulesCertificationPageDto,
  ];

  @override
  final String wireName = r'InstitutionRulesCertificationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesCertificationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionRulesCertificationVersionResponseDto),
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
    InstitutionRulesCertificationPageDto object, {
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
    required InstitutionRulesCertificationPageDtoBuilder result,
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
                      FullType(InstitutionRulesCertificationVersionResponseDto),
                    ]),
                  )
                  as BuiltList<InstitutionRulesCertificationVersionResponseDto>;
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
  InstitutionRulesCertificationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesCertificationPageDtoBuilder();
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
