//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/library_reservation_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_allocation_reservations_controller_reserve201_response.g.dart';

/// LibraryAllocationReservationsControllerReserve201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LibraryAllocationReservationsControllerReserve201Response
    implements
        Built<
          LibraryAllocationReservationsControllerReserve201Response,
          LibraryAllocationReservationsControllerReserve201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LibraryReservationView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LibraryAllocationReservationsControllerReserve201Response._();

  factory LibraryAllocationReservationsControllerReserve201Response([
    void updates(
      LibraryAllocationReservationsControllerReserve201ResponseBuilder b,
    ),
  ]) = _$LibraryAllocationReservationsControllerReserve201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LibraryAllocationReservationsControllerReserve201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryAllocationReservationsControllerReserve201Response>
  get serializer =>
      _$LibraryAllocationReservationsControllerReserve201ResponseSerializer();
}

class _$LibraryAllocationReservationsControllerReserve201ResponseSerializer
    implements
        PrimitiveSerializer<
          LibraryAllocationReservationsControllerReserve201Response
        > {
  @override
  final Iterable<Type> types = const [
    LibraryAllocationReservationsControllerReserve201Response,
    _$LibraryAllocationReservationsControllerReserve201Response,
  ];

  @override
  final String wireName =
      r'LibraryAllocationReservationsControllerReserve201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryAllocationReservationsControllerReserve201Response object, {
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
      specifiedType: const FullType(LibraryReservationView),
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
    LibraryAllocationReservationsControllerReserve201Response object, {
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
    required LibraryAllocationReservationsControllerReserve201ResponseBuilder
    result,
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
                    specifiedType: const FullType(LibraryReservationView),
                  )
                  as LibraryReservationView;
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
  LibraryAllocationReservationsControllerReserve201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        LibraryAllocationReservationsControllerReserve201ResponseBuilder();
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
