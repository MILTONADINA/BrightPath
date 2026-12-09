//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/saas_lifecycle_cancellation_view_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_cancellation_controller_cancel201_response.g.dart';

/// SaasCancellationControllerCancel201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SaasCancellationControllerCancel201Response
    implements
        Built<
          SaasCancellationControllerCancel201Response,
          SaasCancellationControllerCancel201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  SaasLifecycleCancellationViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SaasCancellationControllerCancel201Response._();

  factory SaasCancellationControllerCancel201Response([
    void updates(SaasCancellationControllerCancel201ResponseBuilder b),
  ]) = _$SaasCancellationControllerCancel201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasCancellationControllerCancel201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasCancellationControllerCancel201Response>
  get serializer => _$SaasCancellationControllerCancel201ResponseSerializer();
}

class _$SaasCancellationControllerCancel201ResponseSerializer
    implements
        PrimitiveSerializer<SaasCancellationControllerCancel201Response> {
  @override
  final Iterable<Type> types = const [
    SaasCancellationControllerCancel201Response,
    _$SaasCancellationControllerCancel201Response,
  ];

  @override
  final String wireName = r'SaasCancellationControllerCancel201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasCancellationControllerCancel201Response object, {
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
      specifiedType: const FullType(SaasLifecycleCancellationViewDto),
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
    SaasCancellationControllerCancel201Response object, {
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
    required SaasCancellationControllerCancel201ResponseBuilder result,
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
                    specifiedType: const FullType(
                      SaasLifecycleCancellationViewDto,
                    ),
                  )
                  as SaasLifecycleCancellationViewDto;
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
  SaasCancellationControllerCancel201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasCancellationControllerCancel201ResponseBuilder();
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
