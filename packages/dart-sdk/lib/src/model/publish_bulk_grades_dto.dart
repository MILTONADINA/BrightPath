//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_bulk_grades_dto.g.dart';

/// PublishBulkGradesDto
///
/// Properties:
/// * [ids] - List of grade IDs to publish (max 500)
@BuiltValue()
abstract class PublishBulkGradesDto
    implements Built<PublishBulkGradesDto, PublishBulkGradesDtoBuilder> {
  /// List of grade IDs to publish (max 500)
  @BuiltValueField(wireName: r'ids')
  BuiltList<String> get ids;

  PublishBulkGradesDto._();

  factory PublishBulkGradesDto([void updates(PublishBulkGradesDtoBuilder b)]) =
      _$PublishBulkGradesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishBulkGradesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishBulkGradesDto> get serializer =>
      _$PublishBulkGradesDtoSerializer();
}

class _$PublishBulkGradesDtoSerializer
    implements PrimitiveSerializer<PublishBulkGradesDto> {
  @override
  final Iterable<Type> types = const [
    PublishBulkGradesDto,
    _$PublishBulkGradesDto,
  ];

  @override
  final String wireName = r'PublishBulkGradesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishBulkGradesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'ids';
    yield serializers.serialize(
      object.ids,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishBulkGradesDto object, {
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
    required PublishBulkGradesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.ids.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishBulkGradesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishBulkGradesDtoBuilder();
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
