//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_loss_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_loss_response_dto.g.dart';

/// LibraryLossResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [copyId]
/// * [loanId]
/// * [latestVersion] - Version a reviewer must cite
/// * [state]
/// * [versions]
@BuiltValue()
abstract class LibraryLossResponseDto
    implements Built<LibraryLossResponseDto, LibraryLossResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'copy_id')
  String get copyId;

  @BuiltValueField(wireName: r'loan_id')
  String? get loanId;

  /// Version a reviewer must cite
  @BuiltValueField(wireName: r'latest_version')
  num get latestVersion;

  @BuiltValueField(wireName: r'state')
  LibraryLossResponseDtoStateEnum get state;
  // enum stateEnum {  RECORDED,  REVIEWED,  CORRECTED,  };

  @BuiltValueField(wireName: r'versions')
  BuiltList<LibraryLossVersionResponseDto> get versions;

  LibraryLossResponseDto._();

  factory LibraryLossResponseDto([
    void updates(LibraryLossResponseDtoBuilder b),
  ]) = _$LibraryLossResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryLossResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryLossResponseDto> get serializer =>
      _$LibraryLossResponseDtoSerializer();
}

class _$LibraryLossResponseDtoSerializer
    implements PrimitiveSerializer<LibraryLossResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryLossResponseDto,
    _$LibraryLossResponseDto,
  ];

  @override
  final String wireName = r'LibraryLossResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryLossResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'copy_id';
    yield serializers.serialize(
      object.copyId,
      specifiedType: const FullType(String),
    );
    yield r'loan_id';
    yield object.loanId == null
        ? null
        : serializers.serialize(
            object.loanId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'latest_version';
    yield serializers.serialize(
      object.latestVersion,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LibraryLossResponseDtoStateEnum),
    );
    yield r'versions';
    yield serializers.serialize(
      object.versions,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryLossVersionResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryLossResponseDto object, {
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
    required LibraryLossResponseDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'copy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.copyId = valueDes;
          break;
        case r'loan_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.loanId = valueDes;
          break;
        case r'latest_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.latestVersion = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryLossResponseDtoStateEnum,
                    ),
                  )
                  as LibraryLossResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LibraryLossVersionResponseDto),
                    ]),
                  )
                  as BuiltList<LibraryLossVersionResponseDto>;
          result.versions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryLossResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryLossResponseDtoBuilder();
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

class LibraryLossResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECORDED')
  static const LibraryLossResponseDtoStateEnum RECORDED =
      _$libraryLossResponseDtoStateEnum_RECORDED;
  @BuiltValueEnumConst(wireName: r'REVIEWED')
  static const LibraryLossResponseDtoStateEnum REVIEWED =
      _$libraryLossResponseDtoStateEnum_REVIEWED;
  @BuiltValueEnumConst(wireName: r'CORRECTED')
  static const LibraryLossResponseDtoStateEnum CORRECTED =
      _$libraryLossResponseDtoStateEnum_CORRECTED;

  static Serializer<LibraryLossResponseDtoStateEnum> get serializer =>
      _$libraryLossResponseDtoStateEnumSerializer;

  const LibraryLossResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<LibraryLossResponseDtoStateEnum> get values =>
      _$libraryLossResponseDtoStateEnumValues;
  static LibraryLossResponseDtoStateEnum valueOf(String name) =>
      _$libraryLossResponseDtoStateEnumValueOf(name);
}
