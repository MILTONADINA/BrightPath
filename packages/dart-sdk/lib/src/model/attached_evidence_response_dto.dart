//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attached_evidence_response_dto.g.dart';

/// AttachedEvidenceResponseDto
///
/// Properties:
/// * [id] - Business attachment row id
/// * [fileId] - Bound canonical file id
/// * [name] - Original file name
/// * [type] - MIME type
/// * [size] - Size in bytes
/// * [ingestState] - Always usable: only an inspected file can be attached
@BuiltValue()
abstract class AttachedEvidenceResponseDto
    implements
        Built<AttachedEvidenceResponseDto, AttachedEvidenceResponseDtoBuilder> {
  /// Business attachment row id
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Bound canonical file id
  @BuiltValueField(wireName: r'fileId')
  String get fileId;

  /// Original file name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// MIME type
  @BuiltValueField(wireName: r'type')
  String get type;

  /// Size in bytes
  @BuiltValueField(wireName: r'size')
  num get size;

  /// Always usable: only an inspected file can be attached
  @BuiltValueField(wireName: r'ingestState')
  AttachedEvidenceResponseDtoIngestStateEnum get ingestState;
  // enum ingestStateEnum {  usable,  };

  AttachedEvidenceResponseDto._();

  factory AttachedEvidenceResponseDto([
    void updates(AttachedEvidenceResponseDtoBuilder b),
  ]) = _$AttachedEvidenceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttachedEvidenceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttachedEvidenceResponseDto> get serializer =>
      _$AttachedEvidenceResponseDtoSerializer();
}

class _$AttachedEvidenceResponseDtoSerializer
    implements PrimitiveSerializer<AttachedEvidenceResponseDto> {
  @override
  final Iterable<Type> types = const [
    AttachedEvidenceResponseDto,
    _$AttachedEvidenceResponseDto,
  ];

  @override
  final String wireName = r'AttachedEvidenceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttachedEvidenceResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'fileId';
    yield serializers.serialize(
      object.fileId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    yield r'size';
    yield serializers.serialize(
      object.size,
      specifiedType: const FullType(num),
    );
    yield r'ingestState';
    yield serializers.serialize(
      object.ingestState,
      specifiedType: const FullType(AttachedEvidenceResponseDtoIngestStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttachedEvidenceResponseDto object, {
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
    required AttachedEvidenceResponseDtoBuilder result,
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
        case r'fileId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fileId = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'size':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.size = valueDes;
          break;
        case r'ingestState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AttachedEvidenceResponseDtoIngestStateEnum,
                    ),
                  )
                  as AttachedEvidenceResponseDtoIngestStateEnum;
          result.ingestState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttachedEvidenceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttachedEvidenceResponseDtoBuilder();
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

class AttachedEvidenceResponseDtoIngestStateEnum extends EnumClass {
  /// Always usable: only an inspected file can be attached
  @BuiltValueEnumConst(wireName: r'usable')
  static const AttachedEvidenceResponseDtoIngestStateEnum usable =
      _$attachedEvidenceResponseDtoIngestStateEnum_usable;

  static Serializer<AttachedEvidenceResponseDtoIngestStateEnum>
  get serializer => _$attachedEvidenceResponseDtoIngestStateEnumSerializer;

  const AttachedEvidenceResponseDtoIngestStateEnum._(String name) : super(name);

  static BuiltSet<AttachedEvidenceResponseDtoIngestStateEnum> get values =>
      _$attachedEvidenceResponseDtoIngestStateEnumValues;
  static AttachedEvidenceResponseDtoIngestStateEnum valueOf(String name) =>
      _$attachedEvidenceResponseDtoIngestStateEnumValueOf(name);
}
