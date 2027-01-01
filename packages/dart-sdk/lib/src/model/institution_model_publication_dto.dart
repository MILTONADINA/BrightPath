//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_publication_dto.g.dart';

/// InstitutionModelPublicationDto
///
/// Properties:
/// * [intentId]
/// * [draftId]
/// * [draftNo] - The draft number the publisher read.
@BuiltValue()
abstract class InstitutionModelPublicationDto
    implements
        Built<InstitutionModelPublicationDto,
            InstitutionModelPublicationDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'draft_id')
  String get draftId;

  /// The draft number the publisher read.
  @BuiltValueField(wireName: r'draft_no')
  num get draftNo;

  InstitutionModelPublicationDto._();

  factory InstitutionModelPublicationDto(
          [void updates(InstitutionModelPublicationDtoBuilder b)]) =
      _$InstitutionModelPublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelPublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelPublicationDto> get serializer =>
      _$InstitutionModelPublicationDtoSerializer();
}

class _$InstitutionModelPublicationDtoSerializer
    implements PrimitiveSerializer<InstitutionModelPublicationDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelPublicationDto,
    _$InstitutionModelPublicationDto
  ];

  @override
  final String wireName = r'InstitutionModelPublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelPublicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'draft_id';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
    yield r'draft_no';
    yield serializers.serialize(
      object.draftNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelPublicationDto object, {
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
    required InstitutionModelPublicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'draft_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        case r'draft_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.draftNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelPublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelPublicationDtoBuilder();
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
