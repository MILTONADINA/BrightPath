//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_catalogue_revision_dto.g.dart';

/// CourseCatalogueRevisionDto
///
/// Properties:
/// * [expectedRevision] - The draft revision last read
@BuiltValue()
abstract class CourseCatalogueRevisionDto
    implements
        Built<CourseCatalogueRevisionDto, CourseCatalogueRevisionDtoBuilder> {
  /// The draft revision last read
  @BuiltValueField(wireName: r'expected_revision')
  num get expectedRevision;

  CourseCatalogueRevisionDto._();

  factory CourseCatalogueRevisionDto(
          [void updates(CourseCatalogueRevisionDtoBuilder b)]) =
      _$CourseCatalogueRevisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseCatalogueRevisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseCatalogueRevisionDto> get serializer =>
      _$CourseCatalogueRevisionDtoSerializer();
}

class _$CourseCatalogueRevisionDtoSerializer
    implements PrimitiveSerializer<CourseCatalogueRevisionDto> {
  @override
  final Iterable<Type> types = const [
    CourseCatalogueRevisionDto,
    _$CourseCatalogueRevisionDto
  ];

  @override
  final String wireName = r'CourseCatalogueRevisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseCatalogueRevisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_revision';
    yield serializers.serialize(
      object.expectedRevision,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseCatalogueRevisionDto object, {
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
    required CourseCatalogueRevisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_revision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedRevision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseCatalogueRevisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseCatalogueRevisionDtoBuilder();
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
