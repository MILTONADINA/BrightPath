//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_attachment_dto.g.dart';

/// InstitutionRulesAttachmentDto
///
/// Properties:
/// * [required_]
/// * [minimumWeeks]
@BuiltValue()
abstract class InstitutionRulesAttachmentDto
    implements
        Built<
          InstitutionRulesAttachmentDto,
          InstitutionRulesAttachmentDtoBuilder
        > {
  @BuiltValueField(wireName: r'required')
  bool? get required_;

  @BuiltValueField(wireName: r'minimum_weeks')
  num? get minimumWeeks;

  InstitutionRulesAttachmentDto._();

  factory InstitutionRulesAttachmentDto([
    void updates(InstitutionRulesAttachmentDtoBuilder b),
  ]) = _$InstitutionRulesAttachmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesAttachmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesAttachmentDto> get serializer =>
      _$InstitutionRulesAttachmentDtoSerializer();
}

class _$InstitutionRulesAttachmentDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesAttachmentDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesAttachmentDto,
    _$InstitutionRulesAttachmentDto,
  ];

  @override
  final String wireName = r'InstitutionRulesAttachmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesAttachmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.required_ != null) {
      yield r'required';
      yield serializers.serialize(
        object.required_,
        specifiedType: const FullType.nullable(bool),
      );
    }
    if (object.minimumWeeks != null) {
      yield r'minimum_weeks';
      yield serializers.serialize(
        object.minimumWeeks,
        specifiedType: const FullType.nullable(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesAttachmentDto object, {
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
    required InstitutionRulesAttachmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.required_ = valueDes;
          break;
        case r'minimum_weeks':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.minimumWeeks = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesAttachmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesAttachmentDtoBuilder();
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
