//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bulk_enrollment_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_enroll_dto.g.dart';

/// BulkEnrollDto
///
/// Properties:
/// * [enrollments] - List of enrollments to create
@BuiltValue()
abstract class BulkEnrollDto
    implements Built<BulkEnrollDto, BulkEnrollDtoBuilder> {
  /// List of enrollments to create
  @BuiltValueField(wireName: r'enrollments')
  BuiltList<BulkEnrollmentItemDto> get enrollments;

  BulkEnrollDto._();

  factory BulkEnrollDto([void updates(BulkEnrollDtoBuilder b)]) =
      _$BulkEnrollDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkEnrollDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkEnrollDto> get serializer =>
      _$BulkEnrollDtoSerializer();
}

class _$BulkEnrollDtoSerializer implements PrimitiveSerializer<BulkEnrollDto> {
  @override
  final Iterable<Type> types = const [BulkEnrollDto, _$BulkEnrollDto];

  @override
  final String wireName = r'BulkEnrollDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkEnrollDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'enrollments';
    yield serializers.serialize(
      object.enrollments,
      specifiedType: const FullType(BuiltList, [
        FullType(BulkEnrollmentItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkEnrollDto object, {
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
    required BulkEnrollDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'enrollments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BulkEnrollmentItemDto),
                    ]),
                  )
                  as BuiltList<BulkEnrollmentItemDto>;
          result.enrollments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkEnrollDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkEnrollDtoBuilder();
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
