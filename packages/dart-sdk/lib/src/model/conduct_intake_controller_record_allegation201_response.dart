//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/conduct_allegation_intake_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_intake_controller_record_allegation201_response.g.dart';

/// ConductIntakeControllerRecordAllegation201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ConductIntakeControllerRecordAllegation201Response
    implements
        Built<
          ConductIntakeControllerRecordAllegation201Response,
          ConductIntakeControllerRecordAllegation201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ConductAllegationIntakeView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ConductIntakeControllerRecordAllegation201Response._();

  factory ConductIntakeControllerRecordAllegation201Response([
    void updates(ConductIntakeControllerRecordAllegation201ResponseBuilder b),
  ]) = _$ConductIntakeControllerRecordAllegation201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ConductIntakeControllerRecordAllegation201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductIntakeControllerRecordAllegation201Response>
  get serializer =>
      _$ConductIntakeControllerRecordAllegation201ResponseSerializer();
}

class _$ConductIntakeControllerRecordAllegation201ResponseSerializer
    implements
        PrimitiveSerializer<
          ConductIntakeControllerRecordAllegation201Response
        > {
  @override
  final Iterable<Type> types = const [
    ConductIntakeControllerRecordAllegation201Response,
    _$ConductIntakeControllerRecordAllegation201Response,
  ];

  @override
  final String wireName = r'ConductIntakeControllerRecordAllegation201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductIntakeControllerRecordAllegation201Response object, {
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
      specifiedType: const FullType(ConductAllegationIntakeView),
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
    ConductIntakeControllerRecordAllegation201Response object, {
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
    required ConductIntakeControllerRecordAllegation201ResponseBuilder result,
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
                    specifiedType: const FullType(ConductAllegationIntakeView),
                  )
                  as ConductAllegationIntakeView;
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
  ConductIntakeControllerRecordAllegation201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductIntakeControllerRecordAllegation201ResponseBuilder();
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
