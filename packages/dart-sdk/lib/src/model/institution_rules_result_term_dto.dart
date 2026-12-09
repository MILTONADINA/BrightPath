//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_result_term_dto.g.dart';

/// InstitutionRulesResultTermDto
///
/// Properties:
/// * [term]
/// * [label]
@BuiltValue()
abstract class InstitutionRulesResultTermDto
    implements
        Built<
          InstitutionRulesResultTermDto,
          InstitutionRulesResultTermDtoBuilder
        > {
  @BuiltValueField(wireName: r'term')
  String get term;

  @BuiltValueField(wireName: r'label')
  String get label;

  InstitutionRulesResultTermDto._();

  factory InstitutionRulesResultTermDto([
    void updates(InstitutionRulesResultTermDtoBuilder b),
  ]) = _$InstitutionRulesResultTermDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesResultTermDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesResultTermDto> get serializer =>
      _$InstitutionRulesResultTermDtoSerializer();
}

class _$InstitutionRulesResultTermDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesResultTermDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesResultTermDto,
    _$InstitutionRulesResultTermDto,
  ];

  @override
  final String wireName = r'InstitutionRulesResultTermDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesResultTermDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'term';
    yield serializers.serialize(
      object.term,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesResultTermDto object, {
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
    required InstitutionRulesResultTermDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'term':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.term = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesResultTermDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesResultTermDtoBuilder();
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
