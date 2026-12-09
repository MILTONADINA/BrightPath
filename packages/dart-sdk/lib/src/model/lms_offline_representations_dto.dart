//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_offline_representation_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_representations_dto.g.dart';

/// LmsOfflineRepresentationsDto
///
/// Properties:
/// * [items]
/// * [chosenId]
/// * [downloadOffered]
/// * [textAlternativeRef] - Text or transcript reference
@BuiltValue()
abstract class LmsOfflineRepresentationsDto
    implements
        Built<
          LmsOfflineRepresentationsDto,
          LmsOfflineRepresentationsDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<LmsOfflineRepresentationDto> get items;

  @BuiltValueField(wireName: r'chosen_id')
  String? get chosenId;

  @BuiltValueField(wireName: r'download_offered')
  bool get downloadOffered;

  /// Text or transcript reference
  @BuiltValueField(wireName: r'text_alternative_ref')
  String? get textAlternativeRef;

  LmsOfflineRepresentationsDto._();

  factory LmsOfflineRepresentationsDto([
    void updates(LmsOfflineRepresentationsDtoBuilder b),
  ]) = _$LmsOfflineRepresentationsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflineRepresentationsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflineRepresentationsDto> get serializer =>
      _$LmsOfflineRepresentationsDtoSerializer();
}

class _$LmsOfflineRepresentationsDtoSerializer
    implements PrimitiveSerializer<LmsOfflineRepresentationsDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflineRepresentationsDto,
    _$LmsOfflineRepresentationsDto,
  ];

  @override
  final String wireName = r'LmsOfflineRepresentationsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflineRepresentationsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsOfflineRepresentationDto),
      ]),
    );
    if (object.chosenId != null) {
      yield r'chosen_id';
      yield serializers.serialize(
        object.chosenId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'download_offered';
    yield serializers.serialize(
      object.downloadOffered,
      specifiedType: const FullType(bool),
    );
    if (object.textAlternativeRef != null) {
      yield r'text_alternative_ref';
      yield serializers.serialize(
        object.textAlternativeRef,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflineRepresentationsDto object, {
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
    required LmsOfflineRepresentationsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsOfflineRepresentationDto),
                    ]),
                  )
                  as BuiltList<LmsOfflineRepresentationDto>;
          result.items.replace(valueDes);
          break;
        case r'chosen_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.chosenId = valueDes;
          break;
        case r'download_offered':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.downloadOffered = valueDes;
          break;
        case r'text_alternative_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.textAlternativeRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflineRepresentationsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflineRepresentationsDtoBuilder();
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
