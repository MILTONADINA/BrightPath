//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_material_publication_outcome_dto.g.dart';

/// LmsMaterialPublicationOutcomeDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [versionNo]
@BuiltValue()
abstract class LmsMaterialPublicationOutcomeDto
    implements
        Built<
          LmsMaterialPublicationOutcomeDto,
          LmsMaterialPublicationOutcomeDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  LmsMaterialPublicationOutcomeDto._();

  factory LmsMaterialPublicationOutcomeDto([
    void updates(LmsMaterialPublicationOutcomeDtoBuilder b),
  ]) = _$LmsMaterialPublicationOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsMaterialPublicationOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsMaterialPublicationOutcomeDto> get serializer =>
      _$LmsMaterialPublicationOutcomeDtoSerializer();
}

class _$LmsMaterialPublicationOutcomeDtoSerializer
    implements PrimitiveSerializer<LmsMaterialPublicationOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    LmsMaterialPublicationOutcomeDto,
    _$LmsMaterialPublicationOutcomeDto,
  ];

  @override
  final String wireName = r'LmsMaterialPublicationOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsMaterialPublicationOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsMaterialPublicationOutcomeDto object, {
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
    required LmsMaterialPublicationOutcomeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsMaterialPublicationOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsMaterialPublicationOutcomeDtoBuilder();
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
