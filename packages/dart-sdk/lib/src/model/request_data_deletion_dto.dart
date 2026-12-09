//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'request_data_deletion_dto.g.dart';

/// RequestDataDeletionDto
///
/// Properties:
/// * [reason] - Optional reason for the data deletion request.
/// * [categories] - Optional data categories to delete (defaults to all).
@BuiltValue()
abstract class RequestDataDeletionDto
    implements Built<RequestDataDeletionDto, RequestDataDeletionDtoBuilder> {
  /// Optional reason for the data deletion request.
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Optional data categories to delete (defaults to all).
  @BuiltValueField(wireName: r'categories')
  BuiltList<String>? get categories;

  RequestDataDeletionDto._();

  factory RequestDataDeletionDto([
    void updates(RequestDataDeletionDtoBuilder b),
  ]) = _$RequestDataDeletionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RequestDataDeletionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RequestDataDeletionDto> get serializer =>
      _$RequestDataDeletionDtoSerializer();
}

class _$RequestDataDeletionDtoSerializer
    implements PrimitiveSerializer<RequestDataDeletionDto> {
  @override
  final Iterable<Type> types = const [
    RequestDataDeletionDto,
    _$RequestDataDeletionDto,
  ];

  @override
  final String wireName = r'RequestDataDeletionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RequestDataDeletionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.categories != null) {
      yield r'categories';
      yield serializers.serialize(
        object.categories,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RequestDataDeletionDto object, {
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
    required RequestDataDeletionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'categories':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.categories.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RequestDataDeletionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RequestDataDeletionDtoBuilder();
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
