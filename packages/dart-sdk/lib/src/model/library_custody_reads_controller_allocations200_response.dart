//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/library_allocation_page_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_custody_reads_controller_allocations200_response.g.dart';

/// LibraryCustodyReadsControllerAllocations200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LibraryCustodyReadsControllerAllocations200Response
    implements
        Built<
          LibraryCustodyReadsControllerAllocations200Response,
          LibraryCustodyReadsControllerAllocations200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LibraryAllocationPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LibraryCustodyReadsControllerAllocations200Response._();

  factory LibraryCustodyReadsControllerAllocations200Response([
    void updates(LibraryCustodyReadsControllerAllocations200ResponseBuilder b),
  ]) = _$LibraryCustodyReadsControllerAllocations200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LibraryCustodyReadsControllerAllocations200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryCustodyReadsControllerAllocations200Response>
  get serializer =>
      _$LibraryCustodyReadsControllerAllocations200ResponseSerializer();
}

class _$LibraryCustodyReadsControllerAllocations200ResponseSerializer
    implements
        PrimitiveSerializer<
          LibraryCustodyReadsControllerAllocations200Response
        > {
  @override
  final Iterable<Type> types = const [
    LibraryCustodyReadsControllerAllocations200Response,
    _$LibraryCustodyReadsControllerAllocations200Response,
  ];

  @override
  final String wireName =
      r'LibraryCustodyReadsControllerAllocations200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryCustodyReadsControllerAllocations200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(LibraryAllocationPageDto),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryCustodyReadsControllerAllocations200Response object, {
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
    required LibraryCustodyReadsControllerAllocations200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LibraryAllocationPageDto),
                  )
                  as LibraryAllocationPageDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryCustodyReadsControllerAllocations200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryCustodyReadsControllerAllocations200ResponseBuilder();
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
